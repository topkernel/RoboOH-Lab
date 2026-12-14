"""Platform probes and the capability declaration (design §5.4)."""

from .capabilities import (
    Capabilities,
    CapabilityService,
    RuaLlmInfo,
    ToolchainStatus,
    build_capabilities,
    recommend_rl,
    recommend_vla,
)
from .gpus import GpuInfo, probe_gpus, probe_gpus_async
from .probes import TaskList, list_mjlab_tasks

__all__ = [
    "Capabilities",
    "CapabilityService",
    "GpuInfo",
    "RuaLlmInfo",
    "TaskList",
    "ToolchainStatus",
    "build_capabilities",
    "list_mjlab_tasks",
    "probe_gpus",
    "probe_gpus_async",
    "recommend_rl",
    "recommend_vla",
]
