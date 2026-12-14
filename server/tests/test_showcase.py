"""The shipped RL scene: what it says about itself, and the command that imports it."""

from __future__ import annotations

from collections.abc import Callable
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import pytest

from robooh_lab.settings import ToolchainSettings
from robooh_lab.sim.showcase import (
    CONTROLS,
    HOW_IT_DOES,
    JUMPER,
    SHOWCASES,
    UNRECORDED,
    defaults,
    jumper_tripod,
    main,
)


def test_the_jumper_scene_is_the_tripod_gait_with_its_keys(tmp_path: Path) -> None:
    request = jumper_tripod(
        python="/env/bin/python",
        repo=tmp_path,
        policy=tmp_path / "p.onnx",
        step=1500,
        iterations=1500,
        device="CPU",
    )
    assert request.build_id == "showcase_jumper_tripod" and request.task == "jumper.tripod"
    assert request.policy_name == "PPO · 第 1500 次迭代"
    assert request.policy_summary == "用 PPO（rsl_rl）在 mjrl-lab 里训练出来的速度跟踪策略，跑在 CPU 上。"
    assert request.policy_source == {"step": 1500, "iterations": 1500, "device": "CPU"}
    scene = request.scene
    assert scene.category == "RL 运控" and scene.robot == "跳跳（Jumper）"
    # In none of the course's fifteen lessons: under reinforcement learning, and its own body.
    assert scene.classification == {"lessons": [], "paradigms": ["rl"], "body": JUMPER}
    assert scene.controls == CONTROLS
    by_key = {control.key: control for control in CONTROLS}
    assert (by_key["KeyW"].label, by_key["KeyW"].command, by_key["KeyW"].value) == (
        "前进",
        "twist:lin_vel_x",
        0.5,
    )
    # One key hands the command over and takes it back; the direction keys work without it.
    assert by_key["KeyC"].toggle == {"values": [1.0, 0.0]}
    assert by_key["ArrowLeft"].toggle is None and by_key["ArrowLeft"].value == 0.75
    assert set(scene.terminations) == {"time_out", "fell_over"}
    assert "3–8 秒" in (scene.reset or {}).get("summary", "")


def test_a_policy_whose_training_is_undescribed_still_reads_well(tmp_path: Path) -> None:
    request = jumper_tripod(python=None, repo=None, policy=tmp_path / "p.onnx")
    assert request.policy_name == "PPO"
    assert request.policy_summary == "用 PPO（rsl_rl）在 mjrl-lab 里训练出来的速度跟踪策略。"


def test_how_the_policy_does_is_said_of_the_run_it_was_seen_in(tmp_path: Path) -> None:
    """What a policy was seen doing is a record of one run, not of the scene: of any other
    policy the page says it has no record."""
    seen = jumper_tripod(
        python=None, repo=None, policy=tmp_path / "p.onnx", step=9499, iterations=9498, num_envs=64
    )
    assert seen.scene.description.endswith(HOW_IT_DOES)
    assert "站得很稳" in seen.scene.description and "按住前进，它几乎原地不动" in seen.scene.description
    other = jumper_tripod(
        python=None, repo=None, policy=tmp_path / "p.onnx", step=1500, iterations=1500, num_envs=64
    )
    assert other.scene.description.endswith(UNRECORDED) and HOW_IT_DOES not in other.scene.description
    # The same step of a run with more environments behind it is another policy too.
    bigger = jumper_tripod(python=None, repo=None, policy=tmp_path / "p.onnx", step=9499, num_envs=1024)
    assert bigger.scene.description.endswith(UNRECORDED)
    assert jumper_tripod(python=None, repo=None, policy=None).scene.description.endswith(UNRECORDED)


def test_the_command_needs_a_policy_and_knows_its_scenes(capsys: pytest.CaptureFixture[str]) -> None:
    assert sorted(SHOWCASES) == ["jumper_tripod"]
    with pytest.raises(SystemExit):
        main([])
    assert "--policy" in capsys.readouterr().err
    with pytest.raises(SystemExit):
        main(["nowhere", "--policy", "p.onnx"])
    assert "invalid choice" in capsys.readouterr().err


async def test_the_checkout_comes_from_the_mjrl_toolchain(monkeypatch: pytest.MonkeyPatch) -> None:
    def settings(toolchains: dict[str, Any]) -> Callable[[], Any]:
        return lambda: SimpleNamespace(toolchains=toolchains)

    nothing = settings({})
    monkeypatch.setattr("robooh_lab.settings.Settings", nothing)
    assert await defaults() == (None, None)
    checkout = Path("/somewhere/jumper")
    monkeypatch.setattr(
        "robooh_lab.settings.Settings", settings({"mjrl": ToolchainSettings(kind="uv", project=checkout)})
    )
    # Not a conda environment, so it names no interpreter: `--python` has to.
    assert await defaults() == (None, checkout)
