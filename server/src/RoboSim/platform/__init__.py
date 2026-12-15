"""Platform probes and the capability declaration (design §5.4)."""

from .capabilities import (
    RL_CPU_MAX_ITERATIONS,
    RL_CPU_NUM_ENVS,
    Capabilities,
    CapabilityService,
    RuaLlmInfo,
    ToolchainStatus,
    build_capabilities,
    recommend_rl,
    recommend_rl_cpu,
    recommend_vla,
)
from .gpus import GpuInfo, probe_gpus, probe_gpus_async
from .probes import TaskList, list_mjlab_tasks, list_mjrl_tasks

__all__ = [
    "RL_CPU_MAX_ITERATIONS",
    "RL_CPU_NUM_ENVS",
    "Capabilities",
    "CapabilityService",
    "GpuInfo",
    "RuaLlmInfo",
    "TaskList",
    "ToolchainStatus",
    "build_capabilities",
    "list_mjlab_tasks",
    "list_mjrl_tasks",
    "probe_gpus",
    "probe_gpus_async",
    "recommend_rl",
    "recommend_rl_cpu",
    "recommend_vla",
]
