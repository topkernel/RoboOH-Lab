"""The built-in starter scenes.

Everything here is authored in this repository and MIT-licensed: no third-party meshes or
weights are redistributed. The cart-pole is the "hello world" of control, and it is chosen
because the difference between having a policy and not having one is visible in half a
second.

Its balancing gains were derived offline from this exact MJCF: the dynamics were linearized
with real MuJoCo, a discrete LQR was solved for the 20 ms control period, and the result was
checked in closed loop, exactly as the browser applies it (`tanh(W·x)`, force limit 10 N):

  - policy off, random start tilt         20 / 20 episodes fall within 0.24–0.54 s
  - policy on,  random tilt and velocity   0 / 40 falls in 12 s
  - policy on,  target ±0.3 … ±1.0 m       all six reached, pole never past 0.18 rad
  - policy on,  ±1.5 m/s shove             recovered from the middle of the track
  - policy on,  3 m/s shove                falls (the controller's documented limit)
  - arrow keys, 20 random starts and key sequences   0 / 20 falls, each on its final target

Three terms of the scene's MDP are RoboSim plugins, which the Sim Host registers by name:
the observation (joint state plus the person's commands), the termination (pole past its
limit) and the reset event (a random start tilt, so that "policy off" is not a frozen pole).
"""

from __future__ import annotations

from typing import Any

from ..settings import REPO_ROOT
from .builder import Builtin
from .models import ControlBinding, PolicyMeta, RoboSimBuild, SceneMeta
from .onnx import linear_tanh_model

CARTPOLE_SPEC_VERSION = "10"

#: Force limit of the `push` motor in the MJCF; the policy output is scaled by it.
CARTPOLE_FORCE_LIMIT = 10.0
#: (K/F_MAX) for the state [cart position, pole angle, cart velocity, pole angular velocity],
#: then 1.0 for the human "push" command, which simply adds to the stabilising force, and
#: -K[0] for the target position: feeding back (position - target) moves the cart there.
CARTPOLE_POSITION_GAIN = 0.260484
CARTPOLE_WEIGHTS = [
    CARTPOLE_POSITION_GAIN,
    5.615302,
    0.580738,
    1.315761,
    1.0,
    -CARTPOLE_POSITION_GAIN,
]
#: The "manual" policy's weights: a force on "push" as it is, and a pull towards the target of
#: this many units per metre off it, with nothing for the pole — it does what a beginner would,
#: and the pole falls.
CARTPOLE_MANUAL_PULL = 0.5
CARTPOLE_MANUAL_WEIGHTS = [-CARTPOLE_MANUAL_PULL, 0.0, 0.0, 0.0, 1.0, CARTPOLE_MANUAL_PULL]
#: How fast the arrow keys slide the target, in metres a second: a tap moves the cart a little,
#: most of a second's hold takes it to the end of the track.
CARTPOLE_TARGET_RATE = 1.2
#: An episode ends, and the scene resets, once the pole leans further than this.
CARTPOLE_FALL_ANGLE = 0.35
#: How far the cart may be asked to go (the track itself ends at ±1.2 m).
CARTPOLE_TARGET_LIMIT = 1.1
CARTPOLE_OBS = ["cart_pos", "pole_angle", "cart_vel", "pole_vel", "push_cmd", "target_cmd"]
CARTPOLE_CONTROL_DT = 0.02

#: The joint the policy drives, and the joints it is shown. They differ: the pole's hinge has
#: no actuator, and the engine maps a policy's joints to actuators only when every one of them
#: has an actuator, so `policy_joint_names` must list the slider alone. The hinge is read by
#: the RoboSim observation term, which takes joint names of its own.
CARTPOLE_ACTUATED_JOINTS = ["slider"]
CARTPOLE_OBSERVED_JOINTS = ["slider", "hinge"]

#: What the person drives, in the order the observation reads them.
CARTPOLE_COMMAND_INPUTS = [
    {"type": "slider", "name": "push", "label": "外力", "min": -1, "max": 1, "step": 0.05, "default": 0},
    {
        "type": "slider",
        "name": "target",
        "label": "目标位置",
        "min": -CARTPOLE_TARGET_LIMIT,
        "max": CARTPOLE_TARGET_LIMIT,
        "step": 0.05,
        "default": 0,
    },
]

CARTPOLE_MDP: dict[str, Any] = {
    "id": "mdp_cartpole",
    # The RoboSim Sim Host registers these plugin terms by name when it loads the bundle.
    "observations": {
        "actor": [{"name": "RoboSim_joint_state", "joints": CARTPOLE_OBSERVED_JOINTS, "command": "drive"}]
    },
    # mjswan matches `actuator_names` against the names of the POLICY'S joints, i.e. those
    # in `policy_joint_names` (mjlab's `find_joints_by_actuator_names`), not against the
    # actuators' own names. A pattern that matches none skips the term with nothing but a
    # console warning: the policy acts, and nothing moves (found in the browser).
    "actions": {
        "push": {
            "type": "torque",
            "actuator_names": CARTPOLE_ACTUATED_JOINTS,
            "scale": CARTPOLE_FORCE_LIMIT,
        }
    },
    "commands": {"drive": {"name": "UiCommand", "ui": {"inputs": CARTPOLE_COMMAND_INPUTS}}},
    "terminations": {
        "fallen": {"name": "RoboSim_joint_limit", "params": {"joint": "hinge", "limit": CARTPOLE_FALL_ANGLE}}
    },
    "events": [
        {
            "name": "RoboSim_reset_joints",
            "params": {
                "position": {"hinge": {"magnitude": [0.05, 0.2]}},
                "velocity": {"slider": [-0.3, 0.3]},
            },
        }
    ],
}

CARTPOLE_CONTRACT = {
    "obs_dim": len(CARTPOLE_WEIGHTS),
    "act_dim": 1,
    "control_hz": round(1 / CARTPOLE_CONTROL_DT),
    "obs_order": ["小车位置", "杆角度", "小车速度", "杆角速度", "外力指令", "目标位置"],
    "action": "作用在小车上的水平力（±10 N）",
}

#: (id, name, is the scene's default) in the order the policy picker lists them.
CARTPOLE_POLICY_IDS = [
    ("balance", "平衡控制器", True),
    ("manual", "手动（不平衡）", False),
    ("none", "关闭策略", False),
]


def cartpole_policies() -> dict[str, bytes]:
    weights = [[w] for w in CARTPOLE_WEIGHTS]
    manual = [[w] for w in CARTPOLE_MANUAL_WEIGHTS]
    none = [[0.0] for _ in CARTPOLE_WEIGHTS]
    return {
        "balance": linear_tanh_model(input_name="actor", output_name="action", weights=weights),
        "manual": linear_tanh_model(input_name="actor", output_name="action", weights=manual),
        "none": linear_tanh_model(input_name="actor", output_name="action", weights=none),
    }


def cartpole_build() -> tuple[RoboSimBuild, dict[str, Any], dict[str, bytes]]:
    """(build metadata, document manifest fragment, policy ONNX files) for the built-in cart-pole."""
    contract = dict(CARTPOLE_CONTRACT)
    policies = [
        PolicyMeta(
            id="balance",
            name="平衡控制器",
            role="policy",
            contract=contract,
            summary="线性状态反馈：力 ∝ K·[位置 − 目标, 角度, 速度, 角速度]",
            source={"kind": "builtin", "method": "LQR：用 MuJoCo 物理线性化后求解", "license": "MIT"},
        ),
        PolicyMeta(
            id="manual",
            name="手动（不平衡）",
            role="manual",
            contract=contract,
            summary="不纠正倾倒：只朝你要它去的地方用力，再把你给的力原样加上，杆倒了也不管",
            source={"kind": "builtin", "method": "恒等传递", "license": "MIT"},
        ),
        PolicyMeta(
            id="none",
            name="关闭策略",
            role="none",
            contract=contract,
            summary="不施加任何控制力，只有物理在起作用",
            source={"kind": "builtin", "method": "零输出", "license": "MIT"},
        ),
    ]
    # The arrows take the cart the way they point by sliding the target. A force would not: a
    # cart shoved one way has to chase its falling pole the other, and runs off the track.
    controls = [
        ControlBinding(key=key, label=label, command="drive:target", jog={"rate": way * CARTPOLE_TARGET_RATE})
        for key, label, way in (
            ("ArrowLeft", "向左走", -1.0),
            ("KeyA", "向左走", -1.0),
            ("ArrowRight", "向右走", 1.0),
            ("KeyD", "向右走", 1.0),
        )
    ]
    build = RoboSimBuild(
        id="builtin_cartpole",
        name="倒立摆（内置示例）",
        kind="builtin",
        description="小车在短轨道上滑行，车顶铰接一根杆。平衡控制器不断推小车来接住倒下的杆。",
        source={"kind": "builtin", "repo": "RoboSim", "path": "assets/scenes/cartpole/scene.xml"},
        spec_version=CARTPOLE_SPEC_VERSION,
        scenes=[
            SceneMeta(
                id="cartpole",
                name="倒立摆",
                category="入门",
                robot="小车 + 单节杆",
                classification={
                    "lessons": [1],
                    "paradigms": ["rule"],
                    "body": {"id": "cartpole", "name": "小车 + 单节杆"},
                },
                description=(
                    "一根杆立在小车上，随时会倒。策略读取杆的角度和角速度，决定往哪个方向、"
                    "用多大力推小车，把杆接住。关掉它，不到一秒杆就倒。"
                ),
                license="MIT",
                policies=policies,
                default_policy="balance",
                manual_policy="manual",
                controls=controls,
                push={
                    "command": "drive:push",
                    "value": 1.0,
                    "hold_s": 0.15,
                    "label": "推一下",
                    "direction": "alternate",
                },
                demo={"interval_s": 4.0, "command": "drive:target", "values": [-0.6, 0.6]},
                reset={"summary": "每回合开始时，杆随机向一侧倾斜 3°–11°，小车带一点随机初速"},
                terminations={"fallen": "杆子倾倒"},
                rua={
                    "summary": "小车只能在轨道上沿 x 方向移动，±1.1 米以内",
                    "arms": {
                        "cart": {
                            "joint": "slider",
                            "axes": ["x"],
                            "range": [-CARTPOLE_TARGET_LIMIT, CARTPOLE_TARGET_LIMIT],
                            "command": "drive:target",
                        }
                    },
                },
                collectible=True,
                evaluable=True,
                control_hz=round(1 / CARTPOLE_CONTROL_DT),
                record={
                    "fps": round(1 / CARTPOLE_CONTROL_DT),
                    "obs_names": CARTPOLE_OBS[:4],
                    "action_names": CARTPOLE_OBS[4:],
                    "action_source": "policy",
                    "command_group": "drive",
                    "default_task": "用左右方向键推小车，尽量让杆保持竖直",
                },
            )
        ],
    )
    document = {
        "format": 11,
        "version": "0.14.0",
        "projects": [
            {
                "id": "robosim",
                "name": "RoboSim",
                "default": True,
                "scenes": [
                    {
                        "id": "cartpole",
                        "name": "倒立摆",
                        "scene": "scene.mjz",
                        "control_dt": CARTPOLE_CONTROL_DT,
                        "camera": {
                            "lookat": [0.0, 0.0, 0.35],
                            "distance": 2.0,
                            "elevation": -12.0,
                            "azimuth": 90.0,
                            "origin_type": "WORLD",
                        },
                        "mdps": [CARTPOLE_MDP],
                        "policies": [
                            {
                                "id": policy_id,
                                "name": name,
                                "default": is_default,
                                "mdp": "mdp_cartpole",
                                "onnx": f"policy/{policy_id}.onnx",
                                "policy_joint_names": CARTPOLE_ACTUATED_JOINTS,
                                "policy_num_actions": 1,
                                "default_joint_pos": [0.0] * len(CARTPOLE_ACTUATED_JOINTS),
                                "in_keys": ["actor"],
                                "out_keys": ["action"],
                            }
                            for policy_id, name, is_default in CARTPOLE_POLICY_IDS
                        ],
                    }
                ],
            }
        ],
    }
    return build, document, cartpole_policies()


def cartpole_builtin() -> Builtin:
    """The cart-pole as the registry carries it: its MJCF is the file under `assets/`."""
    build, document, policies = cartpole_build()
    return Builtin(
        build=build,
        document=document,
        policies=policies,
        mjz={"scene.xml": (REPO_ROOT / "assets" / "scenes" / "cartpole" / "scene.xml").read_bytes()},
    )


def builtins() -> list[Builtin]:
    """Every built-in scene bundle, in the order the pickers list them."""
    from .arm_scenes import builtins as arm_builtins

    return [cartpole_builtin(), *arm_builtins()]
