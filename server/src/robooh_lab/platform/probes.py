"""Per-toolchain probes.

Each probe answers three questions a beginner actually has: is it there, what version, and if
it is not there, what should I do about it. Probes run real commands inside the toolchain's
environment rather than inspecting files, so a broken installation reports as broken.
"""

from __future__ import annotations

import json
import re
import shutil
from typing import Any

from pydantic import BaseModel, Field

from ..process import RunResult
from ..toolchains import DisabledToolchain, Toolchain, ToolchainError

_TORCH_PROBE = r"""
import json
out = {"available": False, "backend": None, "devices": [], "error": None}
try:
    import torch
    out["torch"] = torch.__version__
    if torch.cuda.is_available():
        # A ROCm build of torch still calls its devices "cuda"; tell them apart by the HIP tag.
        out["backend"] = "rocm" if getattr(torch.version, "hip", None) else "cuda"
        for i in range(torch.cuda.device_count()):
            p = torch.cuda.get_device_properties(i)
            dev = {"name": p.name, "vram_gb": round(p.total_memory / 2**30, 1)}
            # Not every torch build reports these; ROCm builds do, CUDA builds may not.
            addr = getattr(p, "pci_bus_id", None)
            dev["pci_addr"] = addr.decode() if isinstance(addr, bytes) else addr
            dev["integrated"] = bool(getattr(p, "is_integrated", False))
            out["devices"].append(dev)
    else:
        out["backend"] = "cpu"
    out["available"] = True
except Exception as e:
    out["error"] = repr(e)
print("ROBOOH_PROBE " + json.dumps(out))
"""

_PEFT_PROBE = (
    "import importlib.util, json;"
    "print('ROBOOH_PROBE ' + json.dumps({'peft': importlib.util.find_spec('peft') is not None}))"
)

_MJLAB_PROBE = r"""
import json
out = {"mjlab": None, "warp": None, "warp_device": None, "mujoco_warp": None, "error": None}
try:
    import importlib.metadata as m
    out["mjlab"] = m.version("mjlab")
except Exception as e:
    out["error"] = "mjlab 未安装在该工程环境中: " + repr(e)
try:
    import warp as wp
    out["warp"] = getattr(wp, "__version__", None)
    # The device warp would pick before any kernel runs: "cuda" on CUDA and on ROCm builds, "cpu" otherwise.
    out["warp_device"] = wp.get_preferred_device()
except Exception as e:
    out["error"] = (out["error"] + "; " if out["error"] else "") + "无法导入 warp: " + repr(e)
try:
    import mujoco_warp
    out["mujoco_warp"] = getattr(mujoco_warp, "__version__", None)
except Exception as e:
    out["error"] = (out["error"] + "; " if out["error"] else "") + "无法导入 mujoco_warp: " + repr(e)
print("ROBOOH_PROBE " + json.dumps(out))
"""

_MJSWAN_PROBE = (
    "import json, importlib.metadata as m\n"
    "out = {}\n"
    "for name in ('mjswan', 'mujoco'):\n"
    "    try:\n"
    "        out[name] = m.version(name)\n"
    "    except Exception:\n"
    "        out[name] = None\n"
    "print('ROBOOH_PROBE ' + json.dumps(out))\n"
)

_LEROBOT_VERSION = (
    "import importlib.metadata as m\n"
    "try:\n"
    "    v = m.version('lerobot')\n"
    "except Exception:\n"
    "    v = None\n"
    "print(v or '')\n"
)

MARKER = "ROBOOH_PROBE "


class ToolchainStatus(BaseModel):
    name: str
    configured: bool = True
    available: bool = False
    version: str | None = None
    path: str | None = None
    reason: str | None = None
    fix: str | None = None
    details: dict[str, Any] = Field(default_factory=dict)


class TaskList(BaseModel):
    available: bool = False
    tasks: list[str] = Field(default_factory=list)
    reason: str | None = None


def _marker_json(result: RunResult) -> dict[str, Any] | None:
    if not result.started or result.timed_out:
        return None
    for line in result.stdout.splitlines():
        if line.startswith(MARKER):
            try:
                return json.loads(line[len(MARKER) :])
            except json.JSONDecodeError:
                return None
    return None


def _failure(result: RunResult) -> str:
    if result.error:
        return result.error
    if result.timed_out:
        return "探测超时（环境可能卡在导入阶段）"
    tail = (result.stderr or result.stdout).strip().splitlines()[-1:] or [""]
    return f"探测命令退出码 {result.returncode}：{tail[0][:300]}"


def _disabled(name: str, toolchain: Toolchain) -> ToolchainStatus:
    return ToolchainStatus(
        name=name,
        configured=False,
        available=False,
        reason="未配置该工具链",
        fix="在 robooh.toml 的 [toolchains.<name>] 中配置，或设置 ROBOOH_LAB__TOOLCHAINS__<NAME>__KIND",
        details={"kind": toolchain.settings.kind},
    )


def _unlocated(name: str, toolchain: Toolchain) -> ToolchainStatus | None:
    if isinstance(toolchain, DisabledToolchain):
        return _disabled(name, toolchain)
    return None


async def _python_probe(toolchain: Toolchain, code: str, timeout: float) -> RunResult | None:
    try:
        if toolchain.python() is None and toolchain.settings.kind != "uv":
            return None
        return await toolchain.run(["python", "-c", code], timeout=timeout)
    except ToolchainError:
        return None


# ---------------------------------------------------------------------------------------------
# lerobot
# ---------------------------------------------------------------------------------------------
async def probe_lerobot(toolchain: Toolchain) -> ToolchainStatus:
    early = _unlocated("lerobot", toolchain)
    if early:
        return early
    location = await toolchain.locate()
    if not location.ok:
        return ToolchainStatus(name="lerobot", reason=location.reason, fix=location.fix)
    if toolchain.find("lerobot-train") is None:
        return ToolchainStatus(
            name="lerobot",
            path=str(location.root),
            reason="环境里没有 lerobot-train",
            fix=f"conda activate {toolchain.settings.name} && pip install 'lerobot[smolvla]'",
        )
    version_result = await _python_probe(toolchain, _LEROBOT_VERSION, timeout=60)
    version = (
        (version_result.stdout or "").strip().splitlines()[-1]
        if version_result and version_result.stdout
        else None
    )
    torch_result = await _python_probe(toolchain, _TORCH_PROBE, timeout=180)
    peft_result = await _python_probe(toolchain, _PEFT_PROBE, timeout=60)
    torch = _marker_json(torch_result) if torch_result else None
    peft = bool((_marker_json(peft_result) or {}).get("peft")) if peft_result else False
    if torch is None:
        return ToolchainStatus(
            name="lerobot",
            path=str(location.root),
            version=version,
            available=False,
            reason="无法在该环境中导入 torch：" + (_failure(torch_result) if torch_result else "没有 python"),
            fix="确认该 conda 环境可以运行 python -c 'import torch'",
            details={"peft": peft},
        )
    if torch.get("error"):
        return ToolchainStatus(
            name="lerobot",
            path=str(location.root),
            version=version,
            available=False,
            reason=f"导入 torch 失败：{torch['error']}",
            fix="重新安装与显卡匹配的 torch（NVIDIA 用 CUDA 版，AMD 用 ROCm 版）",
        )
    return ToolchainStatus(
        name="lerobot",
        path=str(location.root),
        version=version,
        available=True,
        details={
            "torch": torch,
            "peft": peft,
            "backend": torch.get("backend"),
            "devices": torch.get("devices", []),
        },
    )


# ---------------------------------------------------------------------------------------------
# mjlab
# ---------------------------------------------------------------------------------------------
async def probe_mjlab(toolchain: Toolchain) -> ToolchainStatus:
    early = _unlocated("mjlab", toolchain)
    if early:
        return early
    location = await toolchain.locate()
    if not location.ok:
        return ToolchainStatus(name="mjlab", reason=location.reason, fix=location.fix)
    result = await _python_probe(toolchain, _MJLAB_PROBE, timeout=240)
    data = _marker_json(result) if result else None
    if data is None:
        return ToolchainStatus(
            name="mjlab",
            path=str(location.root),
            available=False,
            reason=_failure(result) if result else "没有 python",
            fix="在该工程目录执行 uv sync",
        )
    if data.get("mjlab") is None or data.get("warp") is None:
        return ToolchainStatus(
            name="mjlab",
            path=str(location.root),
            version=data.get("mjlab"),
            available=False,
            reason=data.get("error") or "mjlab / warp 不可用",
            fix="在该工程目录执行 uv sync",
            details=data,
        )
    gpu_ready = data.get("warp_device") not in (None, "cpu")
    status = ToolchainStatus(
        name="mjlab",
        path=str(location.root),
        version=data.get("mjlab"),
        available=True,
        details={**data, "gpu_ready": gpu_ready},
    )
    if not gpu_ready:
        status.reason = "mjlab 可导入，但 warp 只能用 CPU：训练需要 GPU 后端"
        status.fix = (
            "官方发行版只支持 NVIDIA（CUDA）。AMD 显卡需要自行编译 ROCm/warp 与 ROCm/mujoco_warp "
            "实验分支，参考 dive-into-embodied-ai 的 AMD 专区；这不在本平台的自动配置范围内"
        )
    return status


_TASK_ROW = re.compile(r"^\s*\|\s*\d+\s*\|\s*(\S+)\s*\|\s*$")


async def list_mjlab_tasks(toolchain: Toolchain) -> TaskList:
    early = _unlocated("mjlab", toolchain)
    if early:
        return TaskList(reason=early.reason)
    location = await toolchain.locate()
    if not location.ok:
        return TaskList(reason=location.reason)
    result = await toolchain.run(["list-envs"], timeout=180, cwd=location.root)
    if not result.started or result.timed_out or result.returncode != 0:
        return TaskList(reason=_failure(result))
    tasks = [m.group(1) for line in result.stdout.splitlines() if (m := _TASK_ROW.match(line))]
    if not tasks:
        return TaskList(reason="list-envs 没有返回任何任务")
    return TaskList(available=True, tasks=tasks)


# ---------------------------------------------------------------------------------------------
# mjswan
# ---------------------------------------------------------------------------------------------
async def probe_mjswan(toolchain: Toolchain) -> ToolchainStatus:
    early = _unlocated("mjswan", toolchain)
    if early:
        return early
    location = await toolchain.locate()
    if not location.ok:
        return ToolchainStatus(name="mjswan", reason=location.reason, fix=location.fix)
    result = await _python_probe(toolchain, _MJSWAN_PROBE, timeout=120)
    data = _marker_json(result) if result else None
    node = shutil.which("node")
    node_version = None
    if node:
        node_result = await toolchain.run([node, "--version"], timeout=10)
        node_version = (node_result.stdout or "").strip().lstrip("v") or None
    if data is None or not data.get("mjswan"):
        return ToolchainStatus(
            name="mjswan",
            path=str(location.root),
            available=False,
            reason=_failure(result) if result else "没有 python",
            fix="建立一个独立环境并安装 mjswan（它固定依赖 mujoco==3.11.0，不要装进 lerobot 环境）",
            details={"node": node_version},
        )
    return ToolchainStatus(
        name="mjswan",
        path=str(location.root),
        version=data.get("mjswan"),
        available=True,
        details={"mujoco": data.get("mujoco"), "node": node_version},
    )


# ---------------------------------------------------------------------------------------------
# ros
# ---------------------------------------------------------------------------------------------
async def probe_ros(toolchain: Toolchain) -> ToolchainStatus:
    early = _unlocated("ros", toolchain)
    if early:
        return early
    location = await toolchain.locate()
    if not location.ok:
        return ToolchainStatus(name="ros", reason=location.reason, fix=location.fix)
    if toolchain.find("ros2") is None:
        return ToolchainStatus(
            name="ros",
            path=str(location.root),
            available=False,
            reason="环境里没有 ros2 命令",
            fix="安装 ROS 2（RoboStack：conda install -c robostack-staging ros-humble-ros-base）",
        )
    env = await toolchain.env()
    distro = env.get("ROS_DISTRO")
    prefix = await toolchain.run(["ros2", "pkg", "prefix", "rosbridge_server"], timeout=60)
    if not prefix.started or prefix.timed_out or prefix.returncode != 0:
        return ToolchainStatus(
            name="ros",
            path=str(location.root),
            version=distro,
            available=False,
            reason="没有安装 rosbridge_server（ROS 2 桥接依赖它）",
            fix=(
                f"conda install -n {toolchain.settings.name} -c robostack-staging "
                f"ros-{distro or 'humble'}-rosbridge-suite"
            ),
            details={"distro": distro},
        )
    return ToolchainStatus(
        name="ros",
        path=str(location.root),
        version=distro,
        available=True,
        details={
            "distro": distro,
            "rosbridge_prefix": (prefix.stdout or "").strip().splitlines()[-1:] or [],
        },
    )


PROBES = {
    "lerobot": probe_lerobot,
    "mjlab": probe_mjlab,
    "mjswan": probe_mjswan,
    "ros": probe_ros,
}
