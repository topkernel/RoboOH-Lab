"""Executor contract: one object per job kind, from config validation to final artifacts.

An Executor never starts processes itself. It hands the JobManager a list of stages to run and
interprets what they print, which keeps the process-lifecycle logic (cancellation, process
groups, logging) in one place and makes every executor's planning and parsing unit-testable.
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from collections.abc import Iterable
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from pydantic import BaseModel

from ..platform.probes import ToolchainStatus
from ..settings import Settings
from ..toolchains import Toolchain, ToolchainRegistry
from .models import PARADIGM_OF_KIND, JobKind, JobPhase


class PlanError(ValueError):
    """The job cannot be planned; the message is shown to the user as the reason."""


@dataclass
class Stage:
    """One subprocess to run, in order. A job may have several (warm-up, then the real run)."""

    name: str
    phase: JobPhase
    argv: list[str]
    cwd: Path | None = None
    #: The toolchain whose environment the stage runs in. None is the job kind's own (the
    #: manager's table); a kind with more than one way to run says which, stage by stage.
    toolchain: str | None = None
    #: Environment overrides layered on top of the toolchain's own environment.
    env: dict[str, str] = field(default_factory=dict)
    label: str = ""

    def as_dict(self) -> dict[str, Any]:
        return {
            "name": self.name,
            "phase": self.phase.value,
            "argv": self.argv,
            "label": self.label,
            "cwd": str(self.cwd) if self.cwd else None,
            "toolchain": self.toolchain,
            "env": self.env,
        }


class Executor(ABC):
    kind: JobKind

    def __init__(self, settings: Settings, registry: ToolchainRegistry) -> None:
        self.settings = settings
        self.registry = registry
        #: Set by the JobManager; lets an executor consult the capability snapshot while planning.
        self.capabilities: Any = None

    # -- identity -------------------------------------------------------------------------------
    @property
    def paradigm(self) -> str:
        return PARADIGM_OF_KIND[self.kind]

    @property
    @abstractmethod
    def model(self) -> type[BaseModel]: ...

    def title(self, config: dict[str, Any]) -> str:
        return self.kind.value

    # -- gate -----------------------------------------------------------------------------------
    def uses_gpu(self, config: dict[str, Any]) -> bool:
        return False

    # -- lifecycle ------------------------------------------------------------------------------
    def validate(self, config: dict[str, Any]) -> dict[str, Any]:
        """Normalized config (defaults filled in). Raises pydantic's ValidationError on bad input."""
        return self.model.model_validate(config).model_dump()

    @abstractmethod
    async def plan(self, job_id: str, config: dict[str, Any], job_dir: Path) -> list[Stage]:
        """The stages to run. Raise PlanError when something makes the job impossible to start."""

    def create_state(self, config: dict[str, Any]) -> Any:
        return None

    def parse_line(
        self, state: Any, stream: str, line: str, stage_name: str = ""
    ) -> Iterable[dict[str, Any]]:
        """Events for one output line: {"type": metric | metrics | log | status | checkpoint | warning
        | error | media, "data": ...}."""
        return ()

    async def poll(self, job_dir: Path, state: Any, stage_name: str = "") -> Iterable[dict[str, Any]]:
        """Events found by looking around while the process runs (e.g. new TensorBoard records)."""
        return ()

    async def finalize(
        self, job_dir: Path, config: dict[str, Any], state: Any, succeeded: bool
    ) -> dict[str, Any]:
        return {}

    # -- helpers --------------------------------------------------------------------------------
    def toolchain(self, name: str) -> Toolchain:
        return self.registry.get(name)

    async def toolchain_env(self, name: str, stage_env: dict[str, str] | None = None) -> dict[str, str]:
        from ..process import env_with

        env = await self.toolchain(name).env()
        return env_with(env, stage_env or {})

    async def toolchain_status(self, name: str) -> ToolchainStatus:
        """The last probe of a toolchain. Refreshes the (cached) snapshot if it has gone stale."""
        if self.capabilities is None:
            return ToolchainStatus(name=name, reason="能力声明尚未就绪")
        return (await self.capabilities.get()).toolchains.get(name) or ToolchainStatus(
            name=name, reason="未探测"
        )
