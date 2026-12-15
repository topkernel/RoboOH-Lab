"""Environment registry: locating toolchains, building commands, capturing environments."""

from __future__ import annotations

import os
import sys
from pathlib import Path

import pytest
from pydantic import ValidationError

from RoboSim.process import run_capture
from RoboSim.settings import ToolchainSettings
from RoboSim.toolchains import (
    CondaToolchain,
    DisabledToolchain,
    ToolchainError,
    UvToolchain,
    create_toolchain,
    discover_conda_root,
)


def _fake_conda(tmp_path: Path, *env_names: str) -> Path:
    root = tmp_path / "miniconda3"
    for name in env_names:
        bindir = root / "envs" / name / "bin"
        bindir.mkdir(parents=True)
        (bindir / "python").write_text("#!/bin/sh\n")
        (bindir / "python").chmod(0o755)
        if name == "lerobot":
            (bindir / "lerobot-train").write_text("#!/bin/sh\n")
            (bindir / "lerobot-train").chmod(0o755)
    return root


async def test_conda_toolchain_resolves_executables_inside_its_env(tmp_path: Path) -> None:
    root = _fake_conda(tmp_path, "lerobot")
    toolchain = CondaToolchain("lerobot", ToolchainSettings(kind="conda", name="lerobot", conda_root=root))
    location = await toolchain.locate()
    assert location.ok and location.root == root / "envs" / "lerobot"
    assert toolchain.python() == str(root / "envs" / "lerobot" / "bin" / "python")
    command = toolchain.command(["lerobot-train", "--steps=10"])
    assert command[:2] == [str(root / "envs" / "lerobot" / "bin" / "lerobot-train"), "--steps=10"]


async def test_conda_location_failure_lists_the_environments_that_do_exist(tmp_path: Path) -> None:
    root = _fake_conda(tmp_path, "base", "other")
    toolchain = CondaToolchain("lerobot", ToolchainSettings(kind="conda", name="lerobot", conda_root=root))
    location = await toolchain.locate()
    assert not location.ok
    assert "lerobot" in location.reason and "other" in location.reason
    assert "conda create -n lerobot" in location.fix


async def test_missing_executable_is_a_clear_error(tmp_path: Path) -> None:
    root = _fake_conda(tmp_path, "lerobot")
    toolchain = CondaToolchain("lerobot", ToolchainSettings(kind="conda", name="lerobot", conda_root=root))
    with pytest.raises(ToolchainError, match="没有可执行文件 lerobot-eval"):
        toolchain.command(["lerobot-eval"])


@pytest.mark.skipif(sys.platform.startswith("win"), reason="posix activation script")
async def test_env_without_conda_sh_falls_back_to_path_and_prefix(tmp_path: Path, monkeypatch) -> None:
    root = _fake_conda(tmp_path, "lerobot")
    monkeypatch.setenv("VIRTUAL_ENV", "/backend/venv")
    toolchain = CondaToolchain("lerobot", ToolchainSettings(kind="conda", name="lerobot", conda_root=root))
    env = await toolchain.env()
    assert env["PATH"].startswith(str(root / "envs" / "lerobot" / "bin"))
    assert env["CONDA_PREFIX"] == str(root / "envs" / "lerobot")
    # The backend's own venv must not leak into the toolchain's processes.
    assert "VIRTUAL_ENV" not in env


async def test_env_can_be_extended_per_toolchain(tmp_path: Path) -> None:
    root = _fake_conda(tmp_path, "lerobot")
    toolchain = CondaToolchain(
        "lerobot",
        ToolchainSettings(kind="conda", name="lerobot", conda_root=root, env={"RoboSim_EXTRA": "1"}),
    )
    assert (await toolchain.env())["RoboSim_EXTRA"] == "1"


def test_conda_root_discovery(monkeypatch, tmp_path: Path) -> None:
    monkeypatch.delenv("CONDA_EXE", raising=False)
    monkeypatch.delenv("CONDA_PREFIX", raising=False)
    exe = tmp_path / "miniconda3" / "bin" / "conda"
    exe.parent.mkdir(parents=True)
    exe.write_text("")
    monkeypatch.setenv("CONDA_EXE", str(exe))
    assert discover_conda_root() == exe.parent.parent
    monkeypatch.delenv("CONDA_EXE")
    monkeypatch.setenv("CONDA_PREFIX", str(tmp_path / "miniconda3" / "envs" / "x"))
    assert discover_conda_root() == tmp_path / "miniconda3"


def test_uv_toolchain_never_syncs_the_users_project(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setattr("shutil.which", lambda name: "/usr/bin/uv" if name == "uv" else None)
    project = tmp_path / "mjlab"
    project.mkdir()
    (project / "pyproject.toml").write_text("[project]\nname='mjlab'\n")
    toolchain = UvToolchain("mjlab", ToolchainSettings(kind="uv", project=project))
    assert toolchain.command(["train", "X"]) == [
        "/usr/bin/uv",
        "run",
        "--no-sync",
        "--project",
        str(project),
        "train",
        "X",
    ]


async def test_uv_toolchain_requires_a_project(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setattr("shutil.which", lambda name: "/usr/bin/uv" if name == "uv" else None)
    toolchain = UvToolchain("mjlab", ToolchainSettings(kind="uv", project=tmp_path / "nope"))
    location = await toolchain.locate()
    assert not location.ok and "pyproject.toml" in location.reason
    with pytest.raises(ToolchainError):
        toolchain.command(["train"])


def test_settings_reject_half_configured_toolchains() -> None:
    with pytest.raises(ValueError, match="requires `name`"):
        ToolchainSettings(kind="conda")
    with pytest.raises(ValueError, match="requires `project`"):
        ToolchainSettings(kind="uv")


async def test_disabled_toolchain_says_so() -> None:
    toolchain = create_toolchain("mjlab", ToolchainSettings())
    assert isinstance(toolchain, DisabledToolchain)
    location = await toolchain.locate()
    assert not location.ok and "未配置" in location.reason
    with pytest.raises(ToolchainError, match="未配置"):
        toolchain.command(["train"])
    result = await toolchain.run(["train"])
    assert result.started is False and "未配置" in (result.error or "")


def test_factory_and_unknown_kind() -> None:
    assert isinstance(create_toolchain("x", ToolchainSettings(kind="system")).__class__, type)
    with pytest.raises(ValidationError, match="kind"):
        ToolchainSettings(kind="bogus")


async def test_run_capture_reports_exit_codes_and_timeouts_without_raising() -> None:
    ok = await run_capture([sys.executable, "-c", "print('hi')"], timeout=30)
    assert (ok.returncode, ok.stdout.strip(), ok.started) == (0, "hi", True)
    failed = await run_capture([sys.executable, "-c", "raise SystemExit(3)"], timeout=30)
    assert failed.returncode == 3
    timeout = await run_capture([sys.executable, "-c", "import time; time.sleep(30)"], timeout=0.3)
    assert timeout.timed_out and timeout.returncode is not None
    missing = await run_capture(["/definitely/not/here"], timeout=5)
    assert missing.started is False and missing.error
    assert "PATH" in dict(os.environ)
