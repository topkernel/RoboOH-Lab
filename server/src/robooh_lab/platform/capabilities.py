"""Capability declaration.

One object answers, for every bench, "can I do this here, and if not, why". The UI never
guesses: every disabled control reads its reason from this snapshot. Rules follow design §5.4:
an OS hard gate, then toolchain readiness, then the GPU backend as the training environment
actually reports it (not the vendor logo on the box).
"""

from __future__ import annotations

import asyncio
import sys
import time
from collections.abc import Awaitable, Callable
from typing import Any, Literal
from urllib.parse import urlparse

import httpx
from pydantic import BaseModel, Field

from .. import __version__
from ..settings import RuaSettings, Settings
from ..toolchains import ToolchainRegistry
from ..util import utcnow_iso
from .gpus import GpuInfo, apply_torch_names, primary_gpu, probe_gpus_async
from .probes import PROBES, ToolchainStatus

CACHE_TTL_S = 30.0

VLA_BROWSER_REPLAY_BLOCKERS = [
    "LeRobot 0.4.4 没有 SmolVLA 的 ONNX 导出路径",
    "mjswan 的策略接口只有状态向量观测，没有图像与语言输入",
    "需要浏览器端的分词器与流匹配（flow matching）推理循环",
    "4.5 亿参数级模型在 ONNX Runtime Web 中的可行性尚未验证",
]


class RuaLlmInfo(BaseModel):
    source: Literal["ollama", "openai_compatible", "none"] = "none"
    available: bool = False
    models: list[str] = Field(default_factory=list)
    reason: str | None = None


class Capabilities(BaseModel):
    version: str = __version__
    os: Literal["linux", "windows", "other"]
    probed_at: str

    training_enabled: bool
    training_reason: str
    vla_supported: bool
    vla_reason: str
    vla_fix: str | None = None
    rl_supported: bool
    rl_reason: str
    rl_fix: str | None = None
    #: The ways there are to train reinforcement learning here, best first: "gpu" is mjlab on an
    #: NVIDIA GPU, "cpu" is mjrl-lab on the processor.
    rl_backends: list[str] = Field(default_factory=list)

    collect_sim_supported: bool
    collect_sim_reason: str
    collect_real_supported: bool
    collect_real_reason: str
    dataset_export_supported: bool
    dataset_export_reason: str

    eval_browser_supported: bool
    eval_browser_reason: str
    eval_server_supported: bool
    eval_server_reason: str

    ros_bridge_supported: bool
    ros_bridge_reason: str
    ros_bridge_fix: str | None = None

    sim_build_supported: bool
    sim_build_reason: str
    sim_playback_supported: bool = True

    vla_browser_replay_supported: Literal[False] = False
    vla_browser_replay_blockers: list[str] = Field(default_factory=lambda: list(VLA_BROWSER_REPLAY_BLOCKERS))

    rua_supported: bool = True
    rua_llm: RuaLlmInfo = RuaLlmInfo()

    remote_training_supported: Literal[False] = False

    gpus: list[dict[str, Any]] = Field(default_factory=list)
    training_tiers: dict[str, Any] = Field(default_factory=dict)
    scenes: dict[str, Any] = Field(default_factory=dict)
    toolchains: dict[str, ToolchainStatus] = Field(default_factory=dict)


# ---------------------------------------------------------------------------------------------
# recommendation tables (numbers come from the original design, restated in docs/DESIGN.md
# §5.4; they are form defaults, not guarantees)
# ---------------------------------------------------------------------------------------------
def recommend_vla(vram_gb: float | None, peft_available: bool) -> dict[str, Any]:
    if vram_gb is None:
        return {"strategy": "unknown", "batch_size": 8, "note": "未探测到显存，使用保守默认值"}
    if vram_gb >= 24:
        return {
            "strategy": "frozen",
            "batch_size": 16,
            "note": "冻结视觉编码器与语言骨干，只训练动作专家",
        }
    if vram_gb >= 16:
        return {
            "strategy": "frozen",
            "batch_size": 8,
            "note": "冻结视觉编码器与语言骨干，只训练动作专家",
        }
    if vram_gb >= 8:
        if peft_available:
            return {"strategy": "lora", "batch_size": 4, "note": "显存有限：使用 LoRA 低秩微调"}
        return {
            "strategy": "small_batch",
            "batch_size": 2,
            "note": "显存有限且未安装 peft：只能用很小的 batch；安装 lerobot[peft] 后可改用 LoRA",
        }
    return {
        "strategy": "insufficient",
        "batch_size": 1,
        "note": "显存不足 8GB，不建议在该显卡上微调 VLA",
    }


def recommend_rl(vram_gb: float | None) -> dict[str, Any] | None:
    if vram_gb is None:
        return {"num_envs": 1024, "note": "未探测到显存，使用保守的并行环境数"}
    if vram_gb >= 24:
        return {"num_envs": 4096, "note": "默认配置"}
    if vram_gb >= 16:
        return {"num_envs": 2048, "note": "适度减少并行环境数"}
    if vram_gb >= 8:
        return {"num_envs": 512, "note": "显存有限，大幅减少并行环境数"}
    return {"num_envs": 64, "note": "显存不足 8GB，只适合很小的验证性训练"}


#: A first run on the processor, and what a job there takes when its config says nothing
#: (jobs/rl.py). Why these numbers: `recommend_rl_cpu`.
RL_CPU_NUM_ENVS = 64
RL_CPU_MAX_ITERATIONS = 300


def recommend_rl_cpu() -> dict[str, Any]:
    """A first run on the processor. Measured on a 32-core machine (2026-12-14) with
    `jumper.tripod`, 8 threads: 64 environments at 0.55–0.65 s an iteration, 256 at 2.1 s,
    1024 at 8.4 s, the task's own default of 4096 at 36 s and 30 GB of memory — which is why a
    processor trains 64. What 64 gives: by the hundredth iteration the robot stands through a
    whole episode (20 s, upright 0.99, never falling); the mean reward keeps climbing for a
    long while (-4 at 300, 27 at 1500, 37 at 9500) while the velocity error barely moves (0.4
    m/s, against commands within ±0.5). At nine and a half thousand it still does not walk: the
    policy was seen in the browser standing its ground under a forward command."""
    return {
        "backend": "cpu",
        "num_envs": RL_CPU_NUM_ENVS,
        "max_iterations": RL_CPU_MAX_ITERATIONS,
        "note": (
            "CPU 后端：64 个并行环境，每次迭代约 0.6 秒，300 次约三分钟；"
            "跳跳约 100 次就能站稳一整个回合（20 秒）。"
            "64 个环境练到近一万次，它站得稳、但还是跟不上速度指令："
            "这个任务是对着 4096 个并行环境调的，32 核机器上那个规模每次迭代约 36 秒"
        ),
    }


def _join(parts: list[str]) -> str:
    return "；".join(p for p in parts if p)


def _backend_line(name: str, label: str, status: ToolchainStatus, ready: bool) -> str | None:
    """`mjrl-lab（CPU）：可用，18 个任务`, or why that way cannot train here. None when it is not
    configured at all, which is no fault of the machine's."""
    if not status.configured:
        return None
    if not ready:
        return f"{name}（{label}）：{status.reason or '不可用'}"
    tasks = status.details.get("tasks") or []
    return f"{name}（{label}）：可用，{len(tasks)} 个任务" if tasks else f"{name}（{label}）：可用"


def os_name() -> Literal["linux", "windows", "other"]:
    if sys.platform.startswith("linux"):
        return "linux"
    if sys.platform.startswith("win"):
        return "windows"
    return "other"


def build_capabilities(
    *,
    os_: Literal["linux", "windows", "other"],
    gpus: list[GpuInfo],
    toolchains: dict[str, ToolchainStatus],
    scenes: dict[str, Any],
    llm: RuaLlmInfo,
) -> Capabilities:
    linux = os_ == "linux"
    lerobot = toolchains.get("lerobot") or ToolchainStatus(name="lerobot", reason="未探测", configured=False)
    mjlab = toolchains.get("mjlab") or ToolchainStatus(name="mjlab", reason="未探测", configured=False)
    mjswan = toolchains.get("mjswan") or ToolchainStatus(name="mjswan", reason="未探测", configured=False)
    mjrl = toolchains.get("mjrl") or ToolchainStatus(name="mjrl", reason="未探测", configured=False)
    ros = toolchains.get("ros") or ToolchainStatus(name="ros", reason="未探测", configured=False)

    primary = primary_gpu(gpus)
    backend = lerobot.details.get("backend") if lerobot.available else None

    # --- imitation learning (VLA) -------------------------------------------------------------
    if not linux:
        vla_supported, vla_reason, vla_fix = (
            False,
            "训练只在 Ubuntu 上提供",
            "在 Ubuntu 上启动后端；Windows 端可使用仿真、采集与评测",
        )
    elif not lerobot.available:
        vla_supported, vla_reason, vla_fix = False, lerobot.reason or "LeRobot 不可用", lerobot.fix
    elif backend == "cpu":
        vla_supported, vla_reason, vla_fix = (
            False,
            "该环境里的 torch 只能用 CPU，VLA 微调需要 GPU",
            "为该环境安装与显卡匹配的 torch（NVIDIA 装 CUDA 版，AMD 装 ROCm 版）",
        )
    elif backend not in ("cuda", "rocm"):
        vla_supported, vla_reason, vla_fix = False, "未探测到可用的 GPU 加速后端", None
    else:
        vla_supported, vla_reason, vla_fix = True, "可用", None

    # --- reinforcement learning ----------------------------------------------------------------
    # Two ways to train: mjlab on an NVIDIA GPU, or mjrl-lab on the processor. Either is enough,
    # and where both are, the GPU is the one to offer first.
    gpu_rl = mjlab.available and bool(mjlab.details.get("gpu_ready"))
    cpu_rl = mjrl.available and bool(mjrl.details.get("cpu_ready"))
    rl_backends = [name for name, ready in (("gpu", gpu_rl), ("cpu", cpu_rl)) if ready]
    #: What each configured way to train says for itself, and the first of them that cannot.
    ways = (
        (mjlab, "mjlab", "GPU", gpu_rl),
        (mjrl, "mjrl-lab", "CPU", cpu_rl),
    )
    said = [
        line
        for line in (_backend_line(name, label, status, ready) for status, name, label, ready in ways)
        if line
    ]
    stuck = next((status for status, _, _, ready in ways if status.configured and not ready), None)
    if not linux:
        rl_supported, rl_reason, rl_fix = False, "训练只在 Ubuntu 上提供", "在 Ubuntu 上启动后端"
    elif rl_backends:
        rl_supported, rl_reason, rl_fix = True, _join(said), None
    elif stuck is not None:
        # Configured, and neither can train here: their own words, and the first one's way out.
        rl_supported, rl_reason, rl_fix = False, _join(said), stuck.fix
    else:
        rl_supported, rl_reason, rl_fix = (
            False,
            "mjlab 与 mjrl-lab 都没有配置",
            "有 NVIDIA 显卡就配置 mjlab；没有就配置 mjrl-lab（[toolchains.mjrl]），它在 CPU 上训练",
        )

    # --- collection -----------------------------------------------------------------------------
    if scenes.get("collectible", 0) > 0:
        collect_sim_supported, collect_sim_reason = True, "有可录制的场景"
    else:
        collect_sim_supported, collect_sim_reason = False, "还没有可录制的场景；先在仿真台添加一个"
    if lerobot.available:
        collect_real_supported, collect_real_reason = True, "LeRobot 已就绪（仍需自行连接机器人）"
    else:
        collect_real_supported, collect_real_reason = False, lerobot.reason or "LeRobot 不可用"
    if lerobot.available:
        dataset_export_supported, dataset_export_reason = True, "可用"
    else:
        dataset_export_supported, dataset_export_reason = (
            False,
            "转换为 LeRobot 格式需要 LeRobot 环境",
        )

    # --- evaluation -----------------------------------------------------------------------------
    if scenes.get("evaluable", 0) > 0:
        eval_browser_supported, eval_browser_reason = True, "有带策略且可评测的场景"
    else:
        eval_browser_supported, eval_browser_reason = (
            False,
            "还没有可评测的场景；需要一个带策略的场景",
        )
    if vla_supported or rl_supported:
        eval_server_supported, eval_server_reason = True, "可用（参数模板待集成验证）"
    else:
        eval_server_supported, eval_server_reason = False, "服务器评测需要至少一种训练能力可用"

    # --- ros bridge -----------------------------------------------------------------------------
    if not linux:
        ros_bridge_supported, ros_bridge_reason, ros_bridge_fix = (
            False,
            "ROS 2 桥接只在 Ubuntu 上提供",
            None,
        )
    elif ros.available:
        ros_bridge_supported, ros_bridge_reason, ros_bridge_fix = True, "可用", None
    else:
        ros_bridge_supported, ros_bridge_reason, ros_bridge_fix = (
            False,
            ros.reason or "ROS 2 环境不可用",
            ros.fix,
        )

    # --- sim builds -----------------------------------------------------------------------------
    # A build runs inside the environment that knows the task, with mjswan added to it from the
    # Lab's own directory (sim/task_build.py), so any one of the three is enough.
    builders = [
        name for name, status in (("mjswan", mjswan), ("mjlab", mjlab), ("mjrl", mjrl)) if status.available
    ]
    if not linux:
        sim_build_supported, sim_build_reason = (
            False,
            "用训练检查点构建场景包只在 Ubuntu 上提供；已有场景包仍可播放",
        )
    elif builders:
        sim_build_supported, sim_build_reason = True, f"可在 {'、'.join(builders)} 环境里构建"
    else:
        sim_build_supported, sim_build_reason = (
            False,
            mjswan.reason or "没有一个配置了的环境能构建场景包",
        )

    training_enabled = vla_supported or rl_supported
    training_reason = _join(
        [
            f"模仿学习：{'可用' if vla_supported else (vla_reason or '不可用')}",
            f"强化学习：{'可用' if rl_supported else (rl_reason or '不可用')}",
        ]
    )

    return Capabilities(
        os=os_,
        probed_at=utcnow_iso(),
        training_enabled=training_enabled,
        training_reason=training_reason,
        vla_supported=vla_supported,
        vla_reason=vla_reason,
        vla_fix=vla_fix,
        rl_supported=rl_supported,
        rl_reason=rl_reason,
        rl_fix=rl_fix,
        rl_backends=rl_backends,
        collect_sim_supported=collect_sim_supported,
        collect_sim_reason=collect_sim_reason,
        collect_real_supported=collect_real_supported,
        collect_real_reason=collect_real_reason,
        dataset_export_supported=dataset_export_supported,
        dataset_export_reason=dataset_export_reason,
        eval_browser_supported=eval_browser_supported,
        eval_browser_reason=eval_browser_reason,
        eval_server_supported=eval_server_supported,
        eval_server_reason=eval_server_reason,
        ros_bridge_supported=ros_bridge_supported,
        ros_bridge_reason=ros_bridge_reason,
        ros_bridge_fix=ros_bridge_fix,
        sim_build_supported=sim_build_supported,
        sim_build_reason=sim_build_reason,
        rua_llm=llm,
        gpus=[gpu.as_dict() for gpu in gpus],
        training_tiers={
            "vla": recommend_vla(primary.vram_gb if primary else None, bool(lerobot.details.get("peft"))),
            "rl": (
                {**recommend_rl(primary.vram_gb if primary else None), "backend": "gpu"}
                if gpu_rl
                else recommend_rl_cpu()
            )
            if rl_supported
            else None,
        },
        scenes=scenes,
        toolchains=toolchains,
    )


def _is_loopback(url: str) -> bool:
    host = (urlparse(url).hostname or "").lower()
    return host in ("127.0.0.1", "localhost", "::1", "")


async def probe_llm(rua: RuaSettings) -> RuaLlmInfo:
    """Look for a local LLM without leaving the machine: Ollama first, then an OpenAI-compatible endpoint."""
    async with httpx.AsyncClient(timeout=2.5) as client:
        ollama = rua.ollama_base_url.rstrip("/")
        if _is_loopback(ollama):
            try:
                response = await client.get(f"{ollama}/api/tags")
                if response.status_code == 200:
                    models = [m.get("name") for m in response.json().get("models", []) if m.get("name")]
                    if models:
                        return RuaLlmInfo(source="ollama", available=True, models=models)
            except (httpx.HTTPError, ValueError):
                pass
        endpoint = rua.default_llm_endpoint.rstrip("/")
        if _is_loopback(endpoint):
            try:
                response = await client.get(f"{endpoint}/models")
                if response.status_code == 200:
                    models = [m.get("id") for m in response.json().get("data", []) if m.get("id")]
                    if models:
                        return RuaLlmInfo(source="openai_compatible", available=True, models=models)
            except (httpx.HTTPError, ValueError):
                pass
    return RuaLlmInfo(reason="没有检测到本地 LLM（Ollama 未运行或没有模型）；对话指挥仍可使用预置规划器")


SceneSummary = Callable[[], dict[str, Any]]


class CapabilityService:
    def __init__(
        self,
        settings: Settings,
        registry: ToolchainRegistry,
        *,
        probes: dict[str, Callable[[Any], Awaitable[ToolchainStatus]]] | None = None,
        gpu_probe: Callable[[], Awaitable[list[GpuInfo]]] | None = None,
        llm_probe: Callable[[RuaSettings], Awaitable[RuaLlmInfo]] | None = None,
        os_probe: Callable[[], Literal["linux", "windows", "other"]] | None = None,
        ttl: float = CACHE_TTL_S,
    ) -> None:
        self.settings = settings
        self.registry = registry
        self._probes = probes or PROBES
        self._gpu_probe = gpu_probe or probe_gpus_async
        self._llm_probe = llm_probe or probe_llm
        self._os_probe = os_probe or os_name
        self._ttl = ttl
        self._cache: Capabilities | None = None
        self._expires = 0.0
        self._lock = asyncio.Lock()
        # Wired by the app once the sim service exists, so capabilities can count scenes.
        self.scene_provider: SceneSummary | None = None

    def invalidate(self) -> None:
        self._expires = 0.0

    def peek(self) -> Capabilities | None:
        """The last snapshot as it stands, probing nothing; None before there was one."""
        return self._cache

    async def get(self) -> Capabilities:
        if self._cache is not None and time.monotonic() < self._expires:
            return self._cache
        return await self.refresh()

    async def refresh(self, *, invalidate_toolchains: bool = True) -> Capabilities:
        async with self._lock:
            if self._cache is not None and time.monotonic() < self._expires and not invalidate_toolchains:
                return self._cache
            if invalidate_toolchains:
                self.registry.invalidate_all()
            names = list(self._probes)
            results = await asyncio.gather(
                *(self._probes[name](self.registry.get(name)) for name in names),
                self._gpu_probe(),
                self._llm_probe(self.settings.rua),
            )
            statuses = dict(zip(names, results[: len(names)], strict=True))
            gpus = results[len(names)]
            llm = results[len(names) + 1]
            lerobot = statuses.get("lerobot")
            if lerobot is not None and lerobot.available:
                gpus = apply_torch_names(gpus, lerobot.details.get("devices") or [])
            scenes = self.scene_provider() if self.scene_provider else {}
            self._cache = build_capabilities(
                os_=self._os_probe(), gpus=gpus, toolchains=statuses, scenes=scenes, llm=llm
            )
            self._expires = time.monotonic() + self._ttl
            return self._cache
