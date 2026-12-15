"""The services the application is made of, assembled once (design §5.1).

One registry of toolchains, one capability service, one registry of scene bundles, one job
manager — wired together here, so that the HTTP routes, a script and the tests all see the same
shape. Nothing here imports a training framework: the backend stays light on dependencies and
reaches every toolchain as a subprocess (design D1).
"""

from __future__ import annotations

import time
from collections.abc import Callable, Sequence
from dataclasses import dataclass

from .checkpoints import CheckpointService
from .jobs.dryrun import DryRunExecutor
from .jobs.executor import Executor
from .jobs.lerobot import LerobotTrainExecutor
from .jobs.manager import JobManager
from .jobs.rl import RlTrainExecutor
from .platform.capabilities import CapabilityService
from .settings import Settings
from .sim.mjswan_build import SimBuildExecutor
from .sim.service import SimService
from .toolchains import ToolchainRegistry

#: Makes the job executors for an assembly: the settings and the registry they will reach their
#: toolchains through.
ExecutorFactory = Callable[[Settings, ToolchainRegistry], Sequence[Executor]]


@dataclass
class Lab:
    """The services the application is made of."""

    settings: Settings
    registry: ToolchainRegistry
    capabilities: CapabilityService
    sim: SimService
    jobs: JobManager
    checkpoints: CheckpointService
    started_at: float


def assemble(
    settings: Settings,
    *,
    capabilities: CapabilityService | None = None,
    executors: ExecutorFactory | None = None,
    dry_run: bool = True,
) -> Lab:
    """The services, wired together.

    `executors` makes the job executors in place of the real ones (tests hand in stand-ins); it
    is given the registry, since executors reach their toolchain through it. `dry_run` adds the
    executor that pretends to train, which is how a machine with no training environment still
    shows what submitting, watching and cancelling a job look like.
    """
    if capabilities is None:
        registry = ToolchainRegistry(settings.toolchains)
        capabilities = CapabilityService(settings, registry)
    else:
        registry = capabilities.registry
    sim = SimService(settings)
    # What there is to collect from and to evaluate in is part of what the machine can do.
    capabilities.scene_provider = sim.summary
    jobs = JobManager(settings, registry, capabilities)
    checkpoints = CheckpointService(jobs, capabilities)

    def real(settings: Settings, registry: ToolchainRegistry) -> list[Executor]:
        build = SimBuildExecutor(settings, registry, sim)
        build.checkpoints = checkpoints
        return [
            LerobotTrainExecutor(settings, registry),
            RlTrainExecutor(settings, registry),
            build,
        ]

    chosen = list((executors or real)(settings, registry))
    if dry_run:
        chosen.append(DryRunExecutor(settings, registry))
    jobs.register(*chosen)
    return Lab(
        settings=settings,
        registry=registry,
        capabilities=capabilities,
        sim=sim,
        jobs=jobs,
        checkpoints=checkpoints,
        started_at=time.time(),
    )
