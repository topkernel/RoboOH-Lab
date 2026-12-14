"""Capability rules (design §5.4): OS gate, toolchain readiness, GPU backend as torch reports it."""

from __future__ import annotations

from conftest import caps_for, status
from robooh_lab.platform import GpuInfo, RuaLlmInfo, ToolchainStatus, recommend_rl, recommend_vla
from robooh_lab.platform.capabilities import VLA_BROWSER_REPLAY_BLOCKERS, os_name

READY = {
    "lerobot": status("lerobot", backend="cuda", peft=False, devices=[]),
    "mjlab": status("mjlab", gpu_ready=True),
    "mjswan": status("mjswan", True),
    "ros": status("ros", True),
}


def test_fully_capable_linux_box() -> None:
    caps = caps_for()
    assert caps.training_enabled and caps.vla_supported and caps.rl_supported
    assert caps.ros_bridge_supported and caps.sim_build_supported
    assert caps.eval_browser_supported and caps.eval_server_supported and caps.dataset_export_supported
    assert caps.sim_playback_supported and caps.rua_supported
    assert caps.training_tiers["vla"]["batch_size"] == 16  # 24 GB card
    assert caps.training_tiers["rl"]["num_envs"] == 4096
    assert caps.vla_browser_replay_supported is False
    assert caps.vla_browser_replay_blockers == VLA_BROWSER_REPLAY_BLOCKERS
    assert caps.remote_training_supported is False


def test_amd_box_can_train_vla_but_not_rl_on_stock_mjlab() -> None:
    mjlab = ToolchainStatus(
        name="mjlab",
        available=True,
        version="1.3.0",
        details={"gpu_ready": False},
        reason="mjlab 可导入，但 warp 只能用 CPU",
        fix="需要 NVIDIA，或 ROCm 实验分支",
    )
    toolchains = {**READY, "lerobot": status("lerobot", backend="rocm", devices=[]), "mjlab": mjlab}
    caps = caps_for(gpus=[GpuInfo("amd", "AMD Radeon RX 7900 XT", 20.0, "torch")], toolchains=toolchains)
    assert caps.vla_supported, "VLA runs on ROCm"
    assert not caps.rl_supported
    assert "warp" in caps.rl_reason and caps.rl_fix == "需要 NVIDIA，或 ROCm 实验分支"
    assert caps.training_enabled
    assert caps.training_tiers["rl"] is None
    assert caps.training_tiers["vla"]["batch_size"] == 8  # 20 GB


def test_amd_box_with_a_working_rocm_warp_counts_as_rl_capable() -> None:
    # The capability follows what the mjlab environment reports, not the vendor logo.
    toolchains = {**READY, "lerobot": status("lerobot", backend="rocm", devices=[])}
    caps = caps_for(gpus=[GpuInfo("amd", "AMD Radeon AI PRO R9700", 32.0, "torch")], toolchains=toolchains)
    assert caps.rl_supported


def test_windows_is_gated_before_anything_else() -> None:
    caps = caps_for(os_="windows")
    assert caps.os == "windows"
    assert not caps.training_enabled and not caps.vla_supported and not caps.rl_supported
    assert not caps.ros_bridge_supported and not caps.sim_build_supported
    assert "Ubuntu" in caps.vla_reason
    # ...but what Windows is for keeps working.
    assert caps.sim_playback_supported and caps.collect_sim_supported and caps.eval_browser_supported


def test_torch_on_cpu_blocks_vla_with_a_fix() -> None:
    toolchains = {**READY, "lerobot": status("lerobot", backend="cpu", devices=[])}
    caps = caps_for(toolchains=toolchains)
    assert not caps.vla_supported
    assert "CPU" in caps.vla_reason
    assert "torch" in caps.vla_fix


def test_missing_toolchains_explain_themselves() -> None:
    broken = status("lerobot", False)
    broken.reason, broken.fix = "环境里没有 lerobot-train", "pip install lerobot"
    caps = caps_for(toolchains={**READY, "lerobot": broken})
    assert (
        not caps.vla_supported
        and caps.vla_reason == "环境里没有 lerobot-train"
        and caps.vla_fix == "pip install lerobot"
    )
    assert not caps.dataset_export_supported and not caps.collect_real_supported
    assert "LeRobot" in caps.dataset_export_reason


def test_ros_bridge_needs_the_bridge_package_not_just_ros() -> None:
    ros = status("ros", False)
    ros.reason, ros.fix = "没有安装 rosbridge_server", "conda install ros-humble-rosbridge-suite"
    caps = caps_for(toolchains={**READY, "ros": ros})
    assert not caps.ros_bridge_supported
    assert (caps.ros_bridge_reason, caps.ros_bridge_fix) == (ros.reason, ros.fix)


def test_collection_and_evaluation_depend_on_having_scenes() -> None:
    empty = caps_for(scenes={"total": 0, "collectible": 0, "evaluable": 0})
    assert not empty.collect_sim_supported and not empty.eval_browser_supported
    assert "场景" in empty.collect_sim_reason


def test_integrated_gpu_memory_does_not_drive_the_tier() -> None:
    gpus = [
        GpuInfo("amd", "AMD Radeon RX 7900 XT", 20.0, "torch", 0, integrated=False),
        GpuInfo("amd", "AMD Radeon Graphics", 29.6, "torch", 1, integrated=True),
    ]
    assert caps_for(gpus=gpus).training_tiers["vla"]["batch_size"] == 8


def test_no_llm_is_reported_not_hidden() -> None:
    llm = RuaLlmInfo(reason="没有检测到本地 LLM")
    caps = caps_for(llm=llm)
    assert caps.rua_llm.available is False and caps.rua_supported is True


def test_recommendation_tables() -> None:
    assert recommend_vla(None, False)["strategy"] == "unknown"
    assert recommend_vla(24, False)["batch_size"] == 16
    assert recommend_vla(12, True)["strategy"] == "lora"
    assert recommend_vla(12, False)["strategy"] == "small_batch"
    assert recommend_vla(4, True)["strategy"] == "insufficient"
    assert [recommend_rl(gb)["num_envs"] for gb in (24, 16, 8, 4)] == [4096, 2048, 512, 64]
    assert recommend_rl(None)["num_envs"] == 1024


def test_os_name_is_a_known_value() -> None:
    assert os_name() in ("linux", "windows", "other")


def test_snapshot_serialises_every_reason() -> None:
    data = caps_for(os_="windows").model_dump()
    for key in (
        "training_reason",
        "vla_reason",
        "rl_reason",
        "collect_sim_reason",
        "eval_browser_reason",
        "ros_bridge_reason",
        "sim_build_reason",
        "dataset_export_reason",
    ):
        assert isinstance(data[key], str) and data[key]
    assert "ToolchainStatus" not in str(data)
