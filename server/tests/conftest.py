"""Shared test fixtures.

Probes are faked throughout so the suite never depends on (or pokes at) whatever training
environments happen to be installed on the machine running it.
"""

from __future__ import annotations

from collections.abc import Awaitable, Callable
from pathlib import Path
from typing import Any

import pytest

from robooh_lab import __version__
from robooh_lab.platform import (
    Capabilities,
    CapabilityService,
    GpuInfo,
    RuaLlmInfo,
    ToolchainStatus,
)
from robooh_lab.platform.capabilities import build_capabilities
from robooh_lab.settings import Settings, ToolchainSettings
from robooh_lab.toolchains import TOOLCHAIN_NAMES, ToolchainRegistry


def make_settings(tmp_path: Path, **overrides: Any) -> Settings:
    # Every toolchain is named, disabled unless said otherwise. Settings sources merge their
    # dicts, so an empty `toolchains` would let the developer's own robooh.toml (which names a
    # conda environment and a checkout on this or that machine) decide what a test sees.
    toolchains = {name: ToolchainSettings(kind="disabled") for name in TOOLCHAIN_NAMES}
    toolchains.update(overrides.pop("toolchains", {}))
    return Settings(server={"data_dir": tmp_path / "data"}, **overrides, toolchains=toolchains)


def status(name: str, available: bool = True, **details: Any) -> ToolchainStatus:
    return ToolchainStatus(
        name=name,
        available=available,
        version=None if not available else "1.0",
        reason=None if available else f"{name} 不可用",
        details=details,
    )


def const(value: Any) -> Callable[[Any], Awaitable[Any]]:
    """A probe that always returns `value`."""

    async def probe(*_: Any) -> Any:
        return value

    return probe


async def _llm(_settings: Any) -> RuaLlmInfo:
    return RuaLlmInfo()


def make_capability_service(
    settings: Settings,
    *,
    os_: str = "linux",
    vla: bool = True,
    rl: bool = False,
    gpus: list[GpuInfo] | None = None,
    scenes: dict[str, Any] | None = None,
    lerobot_available: bool | None = None,
    mjswan: bool = False,
    mjlab: bool = True,
    mjrl: bool = False,
    mjrl_tasks: list[str] | None = None,
    ros: bool = False,
    backend: str = "cuda",
) -> CapabilityService:
    lerobot_ok = lerobot_available if lerobot_available is not None else vla
    tasks = mjrl_tasks if mjrl_tasks is not None else ["jumper.tripod"]
    probes = {
        "lerobot": const(
            status("lerobot", lerobot_ok, backend=backend if vla else "cpu", peft=False, devices=[])
        ),
        "mjlab": const(status("mjlab", mjlab, gpu_ready=rl and mjlab)),
        "mjswan": const(status("mjswan", mjswan)),
        "mjrl": const(status("mjrl", mjrl, cpu_ready=mjrl, tasks=tasks if mjrl else [])),
        "ros": const(status("ros", ros)),
    }
    service = CapabilityService(
        settings,
        ToolchainRegistry(settings.toolchains),
        probes=probes,
        gpu_probe=const(gpus if gpus is not None else [GpuInfo("nvidia", "RTX 4090", 24.0, "pynvml")]),
        llm_probe=_llm,
        os_probe=lambda: os_,  # type: ignore[arg-type]
    )
    if scenes is not None:
        service.scene_provider = lambda: scenes
    return service


def caps_for(**kwargs: Any) -> Capabilities:
    """A capability snapshot without going through the async service (for pure rule tests)."""
    defaults: dict[str, Any] = dict(
        os_="linux",
        gpus=[GpuInfo("nvidia", "RTX 4090", 24.0, "pynvml")],
        toolchains={
            "lerobot": status("lerobot", backend="cuda", peft=False, devices=[]),
            "mjlab": status("mjlab", gpu_ready=True),
            "mjswan": status("mjswan", True),
            "ros": status("ros", True),
        },
        scenes={"total": 1, "collectible": 1, "evaluable": 1},
        llm=RuaLlmInfo(),
    )
    defaults.update(kwargs)
    return build_capabilities(**defaults)


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return make_settings(tmp_path)


def test_version_constant() -> None:
    """Guards the version string that ends up in the capability snapshot."""
    assert __version__.count(".") == 2
