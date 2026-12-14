"""The cart-pole steered from the keyboard, closed loop, in real MuJoCo.

The arrow keys slide the balancing policy's target. Whether the cart then goes the way the arrow
points cannot be read off the weights — a balancing cart first backs up a little, and a cart
shoved one way runs away the other — so it is played out here, as the browser applies the policy:
`tanh(W . obs)` scaled by the motor's force limit, one control step every two physics steps.
Runs where MuJoCo is importable.
"""

from __future__ import annotations

import math
import random
from typing import Any

import pytest

from robooh_lab.settings import REPO_ROOT
from robooh_lab.sim import builtin

SCENE_XML = REPO_ROOT / "assets" / "scenes" / "cartpole" / "scene.xml"
POLICY_WEIGHTS = {"balance": builtin.CARTPOLE_WEIGHTS, "manual": builtin.CARTPOLE_MANUAL_WEIGHTS}

#: Real MuJoCo and NumPy once a test has asked for them; the `scene` fixture sets both.
mujoco: Any = None
np: Any = None


@pytest.fixture
def scene() -> Any:
    """The scene's model in real MuJoCo; the tests that need it are skipped where that is absent."""
    global mujoco, np
    mujoco = pytest.importorskip("mujoco", reason="the closed loop needs real MuJoCo")
    np = pytest.importorskip("numpy")
    return mujoco.MjModel.from_xml_path(str(SCENE_XML))


def jogged(direction: float, seconds: float, then: float) -> list[float]:
    """The target, step by step, while an arrow is held for `seconds` and then let go for `then`."""
    rate = direction * builtin.CARTPOLE_TARGET_RATE
    limit = builtin.CARTPOLE_TARGET_LIMIT
    held = [
        min(limit, max(-limit, rate * step * builtin.CARTPOLE_CONTROL_DT))
        for step in range(round(seconds / builtin.CARTPOLE_CONTROL_DT))
    ]
    return held + [held[-1]] * round(then / builtin.CARTPOLE_CONTROL_DT)


def play(
    model: Any,
    policy: str,
    targets: list[float],
    pushes: list[float] | None = None,
    start: tuple[float, float, float] = (0.0, 0.0, 0.0),
) -> dict[str, Any]:
    """Runs the scene under one policy. Where the cart was every 0.1 s, and whether the pole fell."""
    data = mujoco.MjData(model)
    data.qpos[:] = start[:2]
    data.qvel[:] = [start[2], 0.0]
    mujoco.mj_forward(model, data)
    weights = np.array(POLICY_WEIGHTS[policy])
    every = round(0.1 / builtin.CARTPOLE_CONTROL_DT)
    positions: list[float] = []
    worst = 0.0
    for step, target in enumerate(targets):
        obs = np.array([*data.qpos, *data.qvel, (pushes[step] if pushes else 0.0), target])
        data.ctrl[0] = builtin.CARTPOLE_FORCE_LIMIT * math.tanh(float(weights @ obs))
        for _ in range(2):
            mujoco.mj_step(model, data)
        worst = max(worst, abs(data.qpos[1]))
        if step % every == every - 1:
            positions.append(float(data.qpos[0]))
        if abs(data.qpos[1]) > builtin.CARTPOLE_FALL_ANGLE:
            return {
                "fell_at": step * builtin.CARTPOLE_CONTROL_DT,
                "positions": positions,
                "worst_tilt": worst,
            }
    return {"fell_at": None, "positions": positions, "worst_tilt": worst}


def test_the_arrows_slide_the_target_and_only_the_shove_is_a_force() -> None:
    scene_meta = builtin.cartpole_build()[0].scenes[0]
    controls = scene_meta.controls
    left = [c.jog["rate"] for c in controls if c.key in ("ArrowLeft", "KeyA")]
    right = [c.jog["rate"] for c in controls if c.key in ("ArrowRight", "KeyD")]
    assert left == [-builtin.CARTPOLE_TARGET_RATE] * 2 and right == [builtin.CARTPOLE_TARGET_RATE] * 2
    assert {c.command for c in controls} == {"drive:target"}
    # The shove is a force on top of whatever the policy does, and no key gives it.
    assert scene_meta.push is not None and scene_meta.push["command"] == "drive:push"


@pytest.mark.parametrize("direction", [1.0, -1.0], ids=["right", "left"])
def test_holding_an_arrow_takes_the_cart_that_way_and_the_pole_stays_up(scene: Any, direction: float) -> None:
    run = play(scene, "balance", jogged(direction, 1.0, then=4.0))
    assert run["fell_at"] is None
    assert run["positions"][-1] * direction > 0.2, "the cart did not go the way the arrow points"


def test_the_arrows_survive_random_starts_and_random_keys(scene: Any) -> None:
    draws = random.Random(11)
    limit = builtin.CARTPOLE_TARGET_LIMIT
    for _ in range(20):
        target = 0.0
        targets = []
        for _ in range(5):
            rate = draws.choice([-1.0, 1.0]) * builtin.CARTPOLE_TARGET_RATE
            for _ in range(round(draws.uniform(0.2, 1.6) / builtin.CARTPOLE_CONTROL_DT)):
                target = min(limit, max(-limit, target + rate * builtin.CARTPOLE_CONTROL_DT))
                targets.append(target)
        targets += [target] * round(4.0 / builtin.CARTPOLE_CONTROL_DT)
        tilt = math.radians(draws.uniform(3, 11)) * draws.choice([-1.0, 1.0])
        run = play(scene, "balance", targets, start=(0.0, tilt, draws.uniform(-0.3, 0.3)))
        assert run["fell_at"] is None
        assert abs(run["positions"][-1] - target) < 0.1, "the cart did not end up where the keys left it"


def test_without_balancing_the_keys_still_start_the_cart_that_way(scene: Any) -> None:
    """The manual policy does not keep the pole up, but it must not ignore the keys either."""
    run = play(scene, "manual", jogged(1.0, 1.0, then=0.0))
    assert run["fell_at"] is not None, "a policy that does nothing for the pole should lose it"
    assert run["positions"][2] > 0.02, "the cart did not start towards where the arrow points"


def test_the_shove_is_survived_from_anywhere_near_the_middle(scene: Any) -> None:
    push = builtin.cartpole_build()[0].scenes[0].push
    assert push is not None
    draws = random.Random(5)
    held = round(push["hold_s"] / builtin.CARTPOLE_CONTROL_DT)
    pushes = [push["value"]] * held + [0.0] * round(5.0 / builtin.CARTPOLE_CONTROL_DT)
    for _ in range(20):
        tilt = math.radians(draws.uniform(-3, 3))
        run = play(scene, "balance", [0.0] * len(pushes), pushes, start=(draws.uniform(-0.5, 0.5), tilt, 0.0))
        assert run["fell_at"] is None
        assert max(map(abs, run["positions"])) > 0.1, "the shove was too small to see"
