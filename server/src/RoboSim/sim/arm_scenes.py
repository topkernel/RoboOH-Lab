"""The two ARM101 scenes built on `so101`: a single-arm pick-and-place, and a two-arm towel fold.

Both were rehearsed with real MuJoCo before being written here (`tests/test_so101.py` keeps
the rehearsal): the pick ends with the cube inside the goal, the fold with both creases
turned a half turn. What a person sees is the Sim Host performing those very moves — the
scripts live in the front end (`sim-host/scripts.ts`) and are named in each scene's `demo`.
"""

from __future__ import annotations

import math
from typing import Any

from .builder import Builtin
from .models import ControlBinding, PolicyMeta, RoboSimBuild, SceneMeta
from .so101 import (
    ARM_CONTROL_DT,
    ARM_SPEC_VERSION,
    BASE_ABOVE_TABLE,
    CUBE_HALF,
    CUBE_START,
    GRIPPER_CLOSED,
    GRIPPER_HOME,
    GRIPPER_SPAN,
    HOME_JOINTS,
    PANEL,
    REACH,
    ROBOT_SOURCE,
    TABLE_Z,
    TOWEL_THICKNESS,
    Arm,
    arm_actions,
    compose_scene,
    cube_object,
    goal_object,
    grasp_name,
    gripper_command,
    ik_command,
    pedestal,
    reset_arm,
    room,
    towel_object,
    zero_policy,
)

SCENE_LICENSE = "MIT"
SCENE_SOURCE = {"kind": "builtin", "repo": "RoboSim", "path": "assets/robots/so101/so101.xml"}

ROBOT_SIMPLIFICATIONS = [
    "抓取用约束代替指尖摩擦：夹爪闭合且捏合点在物体旁即视为抓住，松开即放开",
    "机械臂本身不参与碰撞：不会撞到桌子，也不会自碰",
    "外观是用基本几何体重画的，运动学、限位与执行器和开源模型一致",
]


def _teleop_policy(*, obs_order: list[str], act_dim: int) -> PolicyMeta:
    return PolicyMeta(
        id="teleop",
        name="遥操作 / 脚本",
        role="manual",
        contract={
            "obs_dim": len(obs_order),
            "act_dim": act_dim,
            "control_hz": round(1 / ARM_CONTROL_DT),
            "obs_order": obs_order,
            "action": "占位：动作来自人的按键或演示脚本，不来自网络",
        },
        summary="不参与控制：机械臂听人的按键、演示脚本或对话指令",
        source={"kind": "builtin", "method": "零输出占位", "license": SCENE_LICENSE},
    )


def _document(scene: dict[str, Any]) -> dict[str, Any]:
    return {
        "format": 11,
        "version": "0.14.0",
        "projects": [{"id": "robosim", "name": "RoboSim", "default": True, "scenes": [scene]}],
    }


def _policy_entry(mdp: str, joints: list[str], obs_dim: int) -> dict[str, Any]:
    home_gripper = GRIPPER_CLOSED + GRIPPER_HOME * GRIPPER_SPAN
    return {
        "id": "teleop",
        "name": "遥操作 / 脚本",
        "default": True,
        "mdp": mdp,
        "onnx": "policy/teleop.onnx",
        "policy_joint_names": joints,
        "policy_num_actions": len(joints),
        "default_joint_pos": [*HOME_JOINTS, home_gripper] * (len(joints) // 6),
        "in_keys": ["actor"],
        "out_keys": ["action"],
    }


#: How fast the keys move an arm's pinch point, in metres a second (30 degrees a second for
#: the tool's pitch).
KEY_REACH_RATE = 0.10
KEY_PITCH_RATE = 30


def _keys(arm: Arm) -> list[ControlBinding]:
    """The keys that move one arm's pinch point.

    They move it the way the scene's camera shows the table — azimuth 90, so +x is to the right
    of the view and +y away from the viewer — which is the arm's own x and y only while the arm
    faces +x. An arm turned round to face the table's other side, as the fold's right arm is,
    has to be driven the other way on both axes, or "→" would send its hand to the left.
    """

    def on_base(world: tuple[float, float]) -> tuple[str, float]:
        """The arm-frame axis a direction of the world runs along, and its sign there."""
        turned = (
            math.cos(arm.yaw) * world[0] + math.sin(arm.yaw) * world[1],
            -math.sin(arm.yaw) * world[0] + math.cos(arm.yaw) * world[1],
        )
        along_x = abs(turned[0]) > abs(turned[1])
        return ("x" if along_x else "y"), math.copysign(1.0, turned[0] if along_x else turned[1])

    command = arm.arm_command
    sideways, right = on_base((1.0, 0.0))
    depth, away = on_base((0.0, 1.0))

    def jog(key: str, label: str, axis: str, rate: float) -> ControlBinding:
        return ControlBinding(key=key, label=label, command=f"{command}:{axis}", jog={"rate": rate})

    return [
        jog("ArrowRight", "向右移", sideways, right * KEY_REACH_RATE),
        jog("ArrowLeft", "向左移", sideways, -right * KEY_REACH_RATE),
        jog("KeyW", "伸向远处", depth, away * KEY_REACH_RATE),
        jog("KeyS", "伸向近处", depth, -away * KEY_REACH_RATE),
        jog("ArrowUp", "抬高", "z", KEY_REACH_RATE),
        jog("ArrowDown", "降低", "z", -KEY_REACH_RATE),
        jog("KeyD", "手腕竖直", "pitch", KEY_PITCH_RATE),
        jog("KeyA", "手腕放平", "pitch", -KEY_PITCH_RATE),
    ]


# -- what an agent is told about the arm ----------------------------------------------------------------
#
# What an agent needs to drive the arm, and nothing it would have to guess: the frames, the units,
# how the tool can be tilted, and where it cannot reach — measured with the rehearsal's control
# law in real MuJoCo (`tests/test_arm_scenes.py` keeps the telling points).

AGENT_TILT = (
    "工具在「底座—目标点」所在的竖直平面内俯仰，pitch 为俯仰角（0 水平，90° 竖直向下）："
    "yaw 取目标点相对底座的方位角 atan2(y, x) 时姿态完全做得到，yaw 取别的值，差出来的角度如实报在 "
    "orientation_error_rad 里。"
    "实测的工作范围：竖直的工具只在离桌面约 5 厘米以内做得到，离桌 10 厘米时俯仰 60° 左右可行，"
    "越靠近底座越要竖直；够不着的位姿，手会到尽可能近的地方，stop_reason 为 stalled，"
    "position_error_m 与 orientation_error_rad 说明差在哪。"
)


# -- the pick -------------------------------------------------------------------------------------


def pick_build() -> Builtin:
    arm = Arm()
    grasp = {"cube": {"point": [0.0, 0.0, 0.0], "radius": 1.9 * CUBE_HALF, "kind": "weld"}}
    obs_joints = arm.all_joints
    obs_order = [
        *obs_joints,
        *(f"{joint}_vel" for joint in obs_joints),
        "cube_x",
        "cube_y",
        "cube_z",
        "goal_x",
        "goal_y",
        "goal_z",
    ]
    mdp = {
        "id": "mdp_pick",
        "observations": {
            "actor": [
                {"name": "RoboSim_joint_state", "joints": obs_joints},
                {"name": "RoboSim_body_state", "bodies": ["cube"], "sites": ["goal"]},
            ]
        },
        "actions": arm_actions(arm),
        "commands": {arm.arm_command: ik_command(arm, grasp), arm.grip_command: gripper_command(arm)},
        "terminations": {
            "placed": {
                "name": "RoboSim_at_site",
                "params": {
                    "body": "cube",
                    "site": "goal",
                    "radius": 0.05,
                    "release_joint": arm.gripper_joint,
                    "release_above": 0.9,
                },
            },
            "time_out": {"native": "time_out", "time_out": True, "episode_length_s": 45},
        },
        "events": [
            {"name": "RoboSim_reset_joints", "params": reset_arm(arm)},
            {
                "name": "RoboSim_reset_free",
                "params": {
                    "cube": {
                        "pos": [CUBE_START[0], CUBE_START[1], TABLE_Z + CUBE_HALF + 0.0005],
                        "xy": [[-0.03, 0.03], [-0.04, 0.04]],
                        "yaw_deg": [-180, 180],
                    }
                },
            },
        ],
    }
    reach = {key: list(REACH[key]) for key in ("x", "y", "z")}
    meta = SceneMeta(
        id="arm101_pick",
        name="机械臂抓取",
        category="操作臂",
        robot="SO-ARM101 单臂 + 方块",
        # Lessons 3 and 4–5 drive it and record from it; 7 fine-tunes on that data; 12–13 let
        # a dialogue agent drive it.
        classification={
            "lessons": [3, 4, 5, 7, 12, 13],
            "paradigms": ["rule", "il", "rua"],
            "body": {"id": "so101", "name": "SO-ARM101 单臂"},
        },
        description=(
            "一台六自由度机械臂站在桌边。把捏合点移到方块上方，按下夹住，抬起来，"
            "放到绿色目标区里。可以自己用键盘操作，也可以看内置的抓取演示。"
        ),
        license=SCENE_LICENSE,
        source={**SCENE_SOURCE, "robot": ROBOT_SOURCE},
        policies=[_teleop_policy(obs_order=obs_order, act_dim=6)],
        default_policy="teleop",
        manual_policy="teleop",
        controls=[
            *_keys(arm),
            ControlBinding(
                key="Space", label="夹爪 开 / 合", command="grip:opening", toggle={"values": [0.0, 0.9]}
            ),
        ],
        demo={"script": "pick_cube", "label": "抓取放置"},
        reset={
            "summary": "每回合开始时，机械臂回到初始姿态，方块在桌面上随机摆放；回合上限 45 秒",
            "note": f"底座比桌面高 {BASE_ABOVE_TABLE * 100:.0f} 厘米："
            "这个臂的腕关节只能俯仰 95°，底座不放高就够不到桌面",
        },
        terminations={"placed": "方块放进目标区并松开", "time_out": "超时"},
        rua={
            "summary": "臂名 arm。move 的 pose 是捏合点在世界系下的位姿 [x, y, z, roll, pitch, yaw]，"
            "单位米与弧度（固定轴 XYZ）。这个世界系就是臂的底座系：x 向前、y 向左、z 向上，桌面在 z=-0.28，"
            "方块与目标区都在 RoboSim.json 的 reset 与终止条件里。" + AGENT_TILT,
            "arms": {
                "arm": {
                    "kind": "ik",
                    "command": arm.arm_command,
                    "gripper": f"{arm.grip_command}:opening",
                    "site": arm.site,
                    "range": reach,
                    "pitch": list(REACH["pitch"]),
                }
            },
        },
        simplifications=ROBOT_SIMPLIFICATIONS,
        collectible=True,
        evaluable=True,
        control_hz=round(1 / ARM_CONTROL_DT),
        record={
            "fps": 30,
            "obs_names": [*obs_joints, "cube_x", "cube_y", "cube_z"],
            "action_names": list(obs_joints),
            "action_source": "ctrl",
            "action_actuators": list(obs_joints),
            "synthetic": {
                "script": "pick_cube",
                "episodes": 20,
                "note": "由内置抓取脚本在随机摆放的方块上生成，图像取自当前视角",
            },
            "default_task": "把方块放到绿色目标区",
        },
    )
    build = RoboSimBuild(
        id="builtin_arm101_pick",
        name="机械臂抓取（内置示例）",
        kind="builtin",
        description="SO-ARM101 单臂从桌上抓起方块，放进目标区。"
        "键盘遥操作、演示脚本、采集与行为克隆都从这里开始。",
        source=SCENE_SOURCE,
        spec_version=ARM_SPEC_VERSION,
        scenes=[meta],
    )
    document = _document(
        {
            "id": meta.id,
            "name": meta.name,
            "scene": "scene.mjz",
            "control_dt": ARM_CONTROL_DT,
            "camera": {
                "lookat": [0.13, 0.0, -0.17],
                "distance": 0.95,
                "elevation": -22.0,
                "azimuth": 90.0,
                "origin_type": "WORLD",
            },
            "mdps": [mdp],
            "policies": [_policy_entry("mdp_pick", obs_joints, len(obs_order))],
        }
    )
    objects = room((0.14, 0.0), (0.27, 0.21)) + pedestal(0.0) + goal_object() + cube_object()
    mjcf = compose_scene([arm], objects=objects, grasps=[(arm.body, "cube", "weld")])
    return Builtin(
        build=build,
        document=document,
        policies={"teleop": zero_policy(obs_dim=len(obs_order), act_dim=6)},
        mjz={"scene.xml": mjcf.encode("utf-8")},
    )


# -- the fold -------------------------------------------------------------------------------------


def fold_build() -> Builtin:
    left = Arm("left_", (-0.26, 0.0, 0.0), 0.0)
    right = Arm("right_", (0.26, 0.0, 0.0), math.pi)
    arms = (left, right)
    # Each arm pinches near the outer end of its own end panel; both may in principle pinch
    # any panel, so every gripper has a point constraint with each of the three.
    reach = PANEL[0] - 0.014
    points = {
        "towel_1": {"point": [0.014, 0.0, 0.0], "radius": 0.03, "kind": "connect"},
        "towel_2": {"point": [PANEL[0] / 2, 0.0, 0.0], "radius": 0.03, "kind": "connect"},
        "towel_3": {"point": [reach, 0.0, 0.0], "radius": 0.03, "kind": "connect"},
    }
    commands: dict[str, Any] = {}
    actions: dict[str, Any] = {}
    events: list[dict[str, Any]] = []
    joints: list[str] = []
    obs_order: list[str] = []
    for arm in arms:
        commands[arm.arm_command] = ik_command(arm, points)
        commands[arm.grip_command] = gripper_command(arm)
        actions.update(arm_actions(arm))
        events.append({"name": "RoboSim_reset_joints", "params": reset_arm(arm)})
        joints.extend(arm.all_joints)
        obs_order.extend(arm.all_joints)
    obs_order += ["fold_1", "fold_2", "towel_x", "towel_y", "towel_yaw"]
    mdp = {
        "id": "mdp_fold",
        "observations": {
            "actor": [
                {"name": "RoboSim_joint_state", "joints": joints, "joint_vel": False},
                # The first joint term already feeds the state tap once a step; this one must not.
                {
                    "name": "RoboSim_joint_state",
                    "joints": ["fold_1", "fold_2"],
                    "joint_vel": False,
                    "tap": False,
                },
                {"name": "RoboSim_body_state", "bodies": ["towel_1"], "pos": "xy", "yaw": True},
            ]
        },
        "actions": actions,
        "commands": commands,
        "terminations": {
            "folded": {
                "name": "RoboSim_joint_window",
                "params": {
                    "joints": ["fold_1", "fold_2"],
                    "min": -3.6,
                    "max": -2.7,
                    "release_joint": left.gripper_joint,
                    "release_above": 0.9,
                },
            },
            "time_out": {"native": "time_out", "time_out": True, "episode_length_s": 75},
        },
        "events": [
            *events,
            {
                "name": "RoboSim_reset_free",
                "params": {
                    "towel": {
                        "pos": [-PANEL[0] * 1.5, 0.0, TABLE_Z + TOWEL_THICKNESS / 2 + 0.001],
                        "xy": [[-0.01, 0.01], [-0.01, 0.01]],
                        "yaw_deg": [-6, 6],
                    }
                },
            },
        ],
    }
    meta = SceneMeta(
        id="arm101_fold",
        name="双臂叠毛巾",
        category="操作臂",
        robot="SO-ARM101 双臂 + 毛巾",
        # Lesson 1's exercise is this scene with one sentence; 12–13 let a dialogue agent drive
        # it; the capstone folds, clears and throws with both arms.
        classification={
            "lessons": [1, 12, 13, 15],
            "paradigms": ["rule", "rua"],
            "body": {"id": "so101_dual", "name": "SO-ARM101 双臂"},
        },
        description=(
            "两条机械臂隔着一条毛巾面对面。右臂捏住毛巾右端，翻到中间；左臂再捏住左端，"
            "盖上去——三折完成。内置演示会让两条臂接力折完。"
        ),
        license=SCENE_LICENSE,
        source={**SCENE_SOURCE, "robot": ROBOT_SOURCE},
        policies=[_teleop_policy(obs_order=obs_order, act_dim=12)],
        default_policy="teleop",
        manual_policy="teleop",
        controls=[
            *_keys(right),
            ControlBinding(
                key="Space", label="夹爪 开 / 合", command="right_grip:opening", toggle={"values": [0.0, 0.9]}
            ),
        ],
        demo={"script": "fold_towel", "label": "双臂叠毛巾"},
        reset={
            "summary": "每回合开始时，两条臂回到初始姿态，毛巾摊平在桌上；回合上限 75 秒",
            "note": "键盘操作的是右臂；左臂由演示脚本或对话指令驱动",
        },
        terminations={"folded": "毛巾三折完成并松开", "time_out": "超时"},
        rua={
            "summary": "臂名 left 或 right。move 的 pose 是捏合点在世界系下的位姿 "
            "[x, y, z, roll, pitch, yaw]，"
            "单位米与弧度（固定轴 XYZ）。世界系：桌面在 z=-0.28，原点在两臂之间；毛巾沿 x 轴摊开，"
            "中缝在原点；左臂底座在 (-0.26, 0, 0) 朝 +x，右臂底座在 (0.26, 0, 0) 朝 -x。"
            "每条臂的工具在「自己的底座—目标点」所在的竖直平面内俯仰，"
            "pitch 为俯仰角（0 水平，90° 竖直向下）："
            "yaw 取目标点相对该臂底座的方位角（左臂 atan2(y, x+0.26)，右臂 atan2(-y, 0.26-x)）"
            "时姿态完全做得到，"
            "yaw 取别的值，差出来的角度如实报在 orientation_error_rad 里。"
            "实测的工作范围：竖直的工具只在离桌面约 5 厘米以内做得到，离桌 10 厘米时俯仰 60° 左右可行，"
            "越靠近底座越要竖直；够不着的位姿，手会到尽可能近的地方，stop_reason 为 stalled，"
            "position_error_m 与 orientation_error_rad 说明差在哪。"
            "夹爪用 0–1 的归一化开度 gripper：合到 0.5 以下并捏住东西时 opening_status 为 holding，"
            "held 给出捏住的刚体名。",
            "arms": {
                "left": {
                    "kind": "ik",
                    "command": left.arm_command,
                    "gripper": f"{left.grip_command}:opening",
                    "site": left.site,
                    "range": {key: list(REACH[key]) for key in ("x", "y", "z")},
                    "pitch": list(REACH["pitch"]),
                },
                "right": {
                    "kind": "ik",
                    "command": right.arm_command,
                    "gripper": f"{right.grip_command}:opening",
                    "site": right.site,
                    "range": {key: list(REACH[key]) for key in ("x", "y", "z")},
                    "pitch": list(REACH["pitch"]),
                },
            },
        },
        simplifications=[
            *ROBOT_SIMPLIFICATIONS,
            "毛巾是三片铰接的刚性布片，只能沿两条折线折叠，不会垂坠或起皱",
        ],
        collectible=True,
        evaluable=True,
        control_hz=round(1 / ARM_CONTROL_DT),
        record={
            "fps": 30,
            "obs_names": [*joints, "fold_1", "fold_2", "towel_x", "towel_y", "towel_yaw"],
            "action_names": list(joints),
            "action_source": "ctrl",
            "action_actuators": list(joints),
            "synthetic": {
                "script": "fold_towel",
                "episodes": 12,
                "note": "由内置双臂脚本生成，毛巾位置小幅随机",
            },
            "default_task": "两条臂接力把毛巾三折",
        },
    )
    build = RoboSimBuild(
        id="builtin_arm101_fold",
        name="双臂叠毛巾（内置示例）",
        kind="builtin",
        description="两条 SO-ARM101 接力把一条毛巾三折。展示双臂协作，也是一份多臂示教的起点。",
        source=SCENE_SOURCE,
        spec_version=ARM_SPEC_VERSION,
        scenes=[meta],
    )
    document = _document(
        {
            "id": meta.id,
            "name": meta.name,
            "scene": "scene.mjz",
            "control_dt": ARM_CONTROL_DT,
            "camera": {
                "lookat": [0.0, 0.0, -0.19],
                "distance": 1.2,
                "elevation": -26.0,
                "azimuth": 90.0,
                "origin_type": "WORLD",
            },
            "mdps": [mdp],
            "policies": [_policy_entry("mdp_fold", joints, len(obs_order))],
        }
    )
    objects = (
        room((0.0, 0.0), (0.36, 0.21))
        + pedestal(-0.26, "pedestal_left")
        + pedestal(0.26, "pedestal_right")
        + towel_object()
    )
    grasps = [(arm.body, panel, "connect") for arm in arms for panel in points]
    mjcf = compose_scene(arms, objects=objects, grasps=grasps)
    return Builtin(
        build=build,
        document=document,
        policies={"teleop": zero_policy(obs_dim=len(obs_order), act_dim=12)},
        mjz={"scene.xml": mjcf.encode("utf-8")},
    )


def builtins() -> list[Builtin]:
    return [pick_build(), fold_build()]


__all__ = ["builtins", "fold_build", "grasp_name", "pick_build"]
