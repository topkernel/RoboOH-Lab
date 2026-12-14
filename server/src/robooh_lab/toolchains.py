"""Environment registry.

The backend never imports the training or simulation stacks: their versions are locked
against each other and they live in their own environments. A Toolchain knows how to reach
one of them as a subprocess: `command()` builds the argv prefix, `env()` the environment,
`run()` a bounded one-shot command, and `locate()` says whether it is there at all.
"""

from __future__ import annotations

import asyncio
import json
import os
import shutil
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from .process import (
    RunResult,
    env_with,
    executable_name,
    prepend_path,
    python_executable,
    run_capture,
    search_dirs,
)
from .settings import IS_WINDOWS, ToolchainSettings

#: `mjrl` is mjrl-lab (the `jumper` repository): mjlab and rsl_rl with a backend that trains on
#: a CPU. Its checkout is `project`; its environment, a conda one.
TOOLCHAIN_NAMES = ("lerobot", "mjlab", "mjswan", "mjrl", "ros")


class ToolchainError(RuntimeError):
    """A toolchain is missing, disabled or misconfigured; the message is safe to show users."""


@dataclass
class Location:
    ok: bool
    root: Path | None = None
    reason: str | None = None
    fix: str | None = None
    details: dict[str, Any] = field(default_factory=dict)


class Toolchain(ABC):
    name: str

    def __init__(self, name: str, settings: ToolchainSettings) -> None:
        self.name = name
        self.settings = settings
        self._lock = asyncio.Lock()

    # -- lifecycle -------------------------------------------------------------------
    @property
    def configured(self) -> bool:
        return self.settings.kind != "disabled"

    @abstractmethod
    async def locate(self) -> Location: ...

    def invalidate(self) -> None:
        """Forget cached probes; the next `locate()`/`env()` asks the system again."""

    # -- launching -------------------------------------------------------------------
    @abstractmethod
    def command(self, argv: list[str]) -> list[str]:
        """`argv` with the toolchain's launcher prefix; raises ToolchainError when unusable."""

    def python(self) -> str | None:
        """A python interpreter inside the toolchain, if one can be named without probing."""

    @abstractmethod
    async def env(self) -> dict[str, str]:
        """The environment every launched process gets."""

    async def run(
        self,
        argv: list[str],
        *,
        timeout: float = 60.0,
        cwd: Path | None = None,
        env_extra: dict[str, str] | None = None,
    ) -> RunResult:
        try:
            full = self.command(argv)
        except ToolchainError as exc:
            return RunResult(returncode=None, argv=list(argv), error=str(exc))
        env = await self.env()
        if env_extra:
            env = env_with(env, env_extra)
        return await run_capture(full, timeout=timeout, cwd=cwd, env=env)


class DisabledToolchain(Toolchain):
    def __init__(self, name: str, settings: ToolchainSettings) -> None:
        super().__init__(name, settings)

    async def locate(self) -> Location:
        return Location(
            ok=False,
            reason="未配置该工具链",
            fix=(
                "在 robooh.toml 的 [toolchains.<name>] 中配置，"
                "或设置环境变量 ROBOOH_LAB__TOOLCHAINS__<NAME>__KIND"
            ),
        )

    def command(self, argv: list[str]) -> list[str]:
        raise ToolchainError(f"工具链 {self.name} 未配置")

    async def env(self) -> dict[str, str]:
        return dict(os.environ)


class _DirBasedToolchain(Toolchain):
    """A toolchain rooted at a filesystem prefix (a conda env, or the system itself)."""

    async def locate(self) -> Location:  # pragma: no cover - overridden
        raise NotImplementedError

    @abstractmethod
    def _bin_dirs(self) -> list[Path]: ...

    @abstractmethod
    def _root(self) -> Path | None: ...

    def find(self, exe: str) -> Path | None:
        if os.path.isabs(exe):
            return Path(exe) if Path(exe).exists() else None
        return search_dirs(self._bin_dirs(), exe)

    def command(self, argv: list[str]) -> list[str]:
        if not argv:
            raise ToolchainError("空命令")
        found = self.find(argv[0])
        if found is None:
            raise ToolchainError(f"{self.name} 环境中没有可执行文件 {executable_name(argv[0])}")
        return [str(found), *argv[1:]]

    def python(self) -> str | None:
        root = self._root()
        if root is None:
            return None
        exe = python_executable(root)
        return str(exe) if exe.is_file() else None

    async def run_python(
        self, code: str, *, timeout: float = 60.0, env_extra: dict[str, str] | None = None
    ) -> RunResult:
        return await self.run(["python", "-c", code], timeout=timeout, env_extra=env_extra)


class CondaToolchain(_DirBasedToolchain):
    def __init__(self, name: str, settings: ToolchainSettings) -> None:
        super().__init__(name, settings)
        self._location: Location | None = None
        self._env_cache: dict[str, str] | None = None

    def invalidate(self) -> None:
        self._location = None
        self._env_cache = None

    @property
    def env_name(self) -> str:
        return self.settings.name or self.name

    async def locate(self) -> Location:
        async with self._lock:
            if self._location is None:
                self._location = self._locate()
            return self._location

    async def env(self) -> dict[str, str]:
        async with self._lock:
            # Locating here as well, so env() works without a prior locate() call.
            if self._location is None:
                self._location = self._locate()
            if self._env_cache is None:
                self._env_cache = await self._capture_env()
            return dict(self._env_cache)

    def _locate(self) -> Location:
        root = self.settings.conda_root or discover_conda_root()
        if root is None or not root.is_dir():
            return Location(
                ok=False,
                reason="找不到 conda 安装目录",
                fix="安装 conda/miniconda，或在配置中设置 toolchains.<name>.conda_root",
            )
        env_root = root if self.env_name == "base" else root / "envs" / self.env_name
        if not env_root.is_dir():
            names = (
                sorted(p.name for p in (root / "envs").glob("*") if p.is_dir())
                if (root / "envs").is_dir()
                else []
            )
            hint = f"；现有环境：{', '.join(names)}" if names else ""
            return Location(
                ok=False,
                reason=f"conda 环境“{self.env_name}”不存在{hint}",
                fix=f"conda create -n {self.env_name} python=3.11",
            )
        return Location(ok=True, root=env_root, details={"conda_root": str(root)})

    def _root(self) -> Path | None:
        loc = self._location
        return loc.root if loc and loc.ok else None

    def _bin_dirs(self) -> list[Path]:
        root = self._root()
        if root is None:
            return []
        if IS_WINDOWS:
            return [root / "Scripts", root / "Library" / "bin", root]
        return [root / "bin"]

    async def _capture_env(self) -> dict[str, str]:
        loc = self._location
        conda_root = (
            Path(loc.details["conda_root"]) if loc and loc.ok and loc.details.get("conda_root") else None
        )
        env_root = self._root()
        if conda_root is None or env_root is None:
            return env_with(None, self.settings.env)
        conda_sh = conda_root / "etc" / "profile.d" / "conda.sh"
        python = python_executable(env_root)
        # A real `conda activate` is the only faithful way to get the environment RoboStack and
        # friends build in activate.d scripts, so run it once and keep what it produced.
        if not IS_WINDOWS and conda_sh.is_file() and python.is_file():
            script = (
                f'source "{conda_sh}" >/dev/null 2>&1 && '
                f'conda activate "{self.env_name}" >/dev/null 2>&1 && '
                f"exec \"{python}\" -c 'import os, json; print(json.dumps(dict(os.environ)))'"
            )
            result = await run_capture(["bash", "-c", script], timeout=60)
            data = _last_json_line(result.stdout)
            if data is not None:
                return env_with(data, self.settings.env)
        # Fallback: good enough for plain Python envs (no activate.d scripts relied upon).
        env = dict(os.environ)
        env["CONDA_PREFIX"] = str(env_root)
        env["CONDA_DEFAULT_ENV"] = self.env_name
        return prepend_path(env_with(env, self.settings.env), self._bin_dirs())


def _last_json_line(text: str) -> dict[str, str] | None:
    for line in reversed(text.splitlines()):
        line = line.strip()
        if not line.startswith("{"):
            continue
        try:
            data = json.loads(line)
        except json.JSONDecodeError:
            return None
        return data if isinstance(data, dict) else None
    return None


CONDA_ROOT_CANDIDATES = (
    Path("~/miniconda3"),
    Path("~/anaconda3"),
    Path("~/miniforge3"),
    Path("~/mambaforge"),
    Path("~/miniconda"),
    Path("/opt/conda"),
    Path("/opt/miniconda3"),
    Path("/opt/anaconda3"),
)


def discover_conda_root() -> Path | None:
    """Find the conda installation that owns the environments, or None."""
    exe = os.environ.get("CONDA_EXE")
    if exe and Path(exe).is_file():
        return Path(exe).resolve().parent.parent
    prefix = os.environ.get("CONDA_PREFIX")
    if prefix:
        path = Path(prefix)
        return path.parent.parent if path.parent.name == "envs" else path
    which = shutil.which("conda")
    if which:
        resolved = Path(which).resolve()
        if resolved.parent.name in ("bin", "Scripts", "condabin"):
            return resolved.parent.parent
    for candidate in CONDA_ROOT_CANDIDATES:
        expanded = candidate.expanduser()
        if (expanded / "envs").is_dir() or (expanded / "condabin").is_dir():
            return expanded
    return None


class UvToolchain(Toolchain):
    def __init__(self, name: str, settings: ToolchainSettings) -> None:
        super().__init__(name, settings)
        self._location: Location | None = None

    def invalidate(self) -> None:
        self._location = None

    @property
    def uv(self) -> str | None:
        found = shutil.which("uv")
        if found:
            return found
        local = Path.home() / ".local" / "bin" / executable_name("uv")
        return str(local) if local.is_file() else None

    async def locate(self) -> Location:
        if self._location is None:
            self._location = self._locate()
        return self._location

    def _locate(self) -> Location:
        uv = self.uv
        if uv is None:
            return Location(
                ok=False,
                reason="找不到 uv",
                fix="安装 uv：https://docs.astral.sh/uv/getting-started/installation/",
            )
        project = (self.settings.project or Path(".")).expanduser()
        if not (project / "pyproject.toml").is_file():
            return Location(
                ok=False,
                reason=f"{project} 不是 uv 工程（没有 pyproject.toml）",
                fix="克隆目标仓库后，在配置中设置 toolchains.<name>.project 指向其根目录",
            )
        return Location(ok=True, root=project.resolve(), details={"uv": uv})

    def _prefix(self) -> list[str]:
        loc = self._location
        uv = loc.details.get("uv") if loc and loc.ok else self.uv
        if uv is None or self.settings.project is None:
            raise ToolchainError(f"工具链 {self.name} 未配置或找不到 uv")
        project = self.settings.project.expanduser()
        if not (project / "pyproject.toml").is_file():
            raise ToolchainError(f"{project} 不是 uv 工程（没有 pyproject.toml）")
        prefix = [uv, "run", "--no-sync", "--project", str(project)]
        if self.settings.python:
            prefix += ["--python", self.settings.python]
        return prefix

    def command(self, argv: list[str]) -> list[str]:
        if not argv:
            raise ToolchainError("空命令")
        # --no-sync: the platform never mutates the user's project environment behind their back.
        return [*self._prefix(), *argv]

    def python(self) -> str | None:
        return None

    async def env(self) -> dict[str, str]:
        return env_with(None, self.settings.env)


class SystemToolchain(_DirBasedToolchain):
    async def locate(self) -> Location:
        return Location(ok=True, root=Path("/"))

    def invalidate(self) -> None:
        return None

    def _root(self) -> Path | None:
        return None

    def _bin_dirs(self) -> list[Path]:
        from .process import path_entries

        return [Path(p) for p in path_entries(dict(os.environ))]

    async def env(self) -> dict[str, str]:
        return env_with(None, self.settings.env)


def create_toolchain(name: str, settings: ToolchainSettings) -> Toolchain:
    kind = settings.kind
    if kind == "disabled":
        return DisabledToolchain(name, settings)
    if kind == "conda":
        return CondaToolchain(name, settings)
    if kind == "uv":
        return UvToolchain(name, settings)
    if kind == "system":
        return SystemToolchain(name, settings)
    raise ToolchainError(f"未知的工具链类型 {kind}")


class ToolchainRegistry:
    """The named toolchains the platform knows about, built from settings."""

    def __init__(self, toolchains: dict[str, ToolchainSettings]) -> None:
        self.items: dict[str, Toolchain] = {
            name: create_toolchain(name, toolchains.get(name, ToolchainSettings()))
            for name in TOOLCHAIN_NAMES
        }

    def get(self, name: str) -> Toolchain:
        return self.items[name]

    def invalidate_all(self) -> None:
        for toolchain in self.items.values():
            toolchain.invalidate()
