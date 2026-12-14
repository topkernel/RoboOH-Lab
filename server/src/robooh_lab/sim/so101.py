"""SO-ARM101 (SO-101): the arm model, how a scene instantiates it, and the terms that drive it.

`assets/robots/so101/so101.xml` is one arm. A scene composes it here, in the backend, with
nothing but the standard library: as many copies as the scene needs, each with its own name
prefix and mount pose, around the scene's own objects. So one robot file serves the
single-arm pick and the two-arm fold, and no MJCF is duplicated by hand.

The arm is driven through two mjswan commands, which is what the Sim Host's `robooh_ik`
plugin implements (see `ik_command`):

  - the arm's command is "put the pinch point there, with the tool pointing so". It carries
    joint targets, and an action term of type `joint_position_command` writes them straight
    to the position servos. Its width must equal the number of joints the term matches, or
    mjswan drops the term (read from its 0.14.0 `runtime.ts`).
  - the gripper is one slider, 0 closed … 1 open, scaled into the jaw joint's range.

Nothing here imports MuJoCo. What needed it was measured offline, with this very file, and
is stated below; `tests/test_so101.py` re-checks it where MuJoCo is importable.
"""

from __future__ import annotations

import copy
import math
from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path
from typing import Any
from xml.etree import ElementTree as ET

from .onnx import linear_tanh_model

#: server/src/robooh_lab/sim/so101.py -> the repository root, so this module needs no settings.
ROBOT_XML = Path(__file__).resolve().parents[4] / "assets" / "robots" / "so101" / "so101.xml"
ROBOT_SOURCE = {
    "kind": "open_model",
    "repo": "TheRobotStudio/SO-ARM100",
    "path": "Simulation/SO101/so101_new_calib.xml",
    "license": "Apache-2.0",
    "note": "运动学、惯量、限位与执行器增益取自开源模型；外观是 RoboOH-Lab 用基本几何体重画的",
}

#: The five joints from the base outwards, and the jaw.
ARM_JOINTS = ("shoulder_pan", "shoulder_lift", "elbow_flex", "wrist_flex", "wrist_roll")
GRIPPER_JOINT = "gripper"
#: The jaw closes on the LOW end of its range: the moving jaw swings away from the fixed
#: one as the value grows, through as much as 100 degrees.
GRIPPER_CLOSED = -0.17453297762778586
GRIPPER_OPEN = 1.7453291995659765
GRIPPER_SPAN = GRIPPER_OPEN - GRIPPER_CLOSED
GRIPPER_HOME = 0.6
#: Where the jaws meet the world (the open model's `gripperframe`): its x axis points out
#: along the jaws, so that is the "tool" direction the arm command aims.
PINCH_SITE = "pinch"
GRIPPER_BODY = "gripper"
BASE_BODY = "base"

#: The table top this far below the arm's base. The arm cannot pick from a table its base
#: sits on: with the elbow limited to ±97° and the wrist pitch to ±95°, reaching low means
#: coming at objects from underneath. Measured with real MuJoCo over the reach below, the
#: share of top-down grasps that clear the table is 0 at 4 cm, a thin ring at 10, half the
#: area at 16, and all of it at 28.
BASE_ABOVE_TABLE = 0.28
TABLE_Z = -BASE_ABOVE_TABLE

#: Where a fresh episode leaves the arm: the pinch 22 cm ahead and 12 cm above the table,
#: the tool tilted 60 degrees down. A vertical tool only reaches a thin layer just above
#: the table (the wrist pitch stops at 95 degrees), so lifting means tilting — measured:
#: 90 degrees lifts 2–4 cm, 80 lifts 4–6, 70 lifts 8–10, 60 lifts 12–14. The joint values are
#: the least-effort IK solution for that pose, found with real MuJoCo (tests/test_so101.py).
HOME_POSE = (0.22, 0.0, -0.16, 60.0)
HOME_JOINTS = (-0.00131, -0.71106, 1.27317, -1.60657, 0.04376)
#: The arm's reach in its own base frame, x ahead, y left, z up, pitch in degrees above
#: horizontal (90 is straight down). It bounds the sliders; it does not promise that every
#: point of the box goes with every pitch, and the page says so.
REACH = {"x": (0.08, 0.34), "y": (-0.20, 0.20), "z": (-0.276, -0.04), "pitch": (0.0, 90.0)}
#: Metres per second at which the commanded point moves towards its target.
IK_SPEED = 0.15
ARM_CONTROL_DT = 0.02
ARM_SPEC_VERSION = "5"

#: The pick scene's cube, and where it may start.
CUBE_HALF = 0.02
CUBE_MASS = 0.03
CUBE_START = (0.20, -0.05)
GOAL = (0.21, 0.11)
#: The towel: three panels in a row, joined along their bottom edges. Each join is a hinge
#: plus a short slide, because a panel turned over onto its neighbour has to rise by one
#: thickness; a bare hinge makes the fold fight itself.
PANEL = (0.08, 0.16)
TOWEL_THICKNESS = 0.008
PANEL_MASS = 0.033
FOLD_SLIDE = 2 * TOWEL_THICKNESS


@dataclass(frozen=True)
class Arm:
    """One copy of the robot in a scene."""

    prefix: str = ""  # "" for a lone arm, "left_" / "right_" when there are two
    pos: tuple[float, float, float] = (0.0, 0.0, 0.0)
    yaw: float = 0.0  # about z, radians: pi turns the arm to face -x

    @property
    def joints(self) -> list[str]:
        return [self.prefix + joint for joint in ARM_JOINTS]

    @property
    def all_joints(self) -> list[str]:
        return [*self.joints, self.gripper_joint]

    @property
    def gripper_joint(self) -> str:
        return self.prefix + GRIPPER_JOINT

    @property
    def site(self) -> str:
        return self.prefix + PINCH_SITE

    @property
    def body(self) -> str:
        return self.prefix + GRIPPER_BODY

    @property
    def base(self) -> str:
        return self.prefix + BASE_BODY

    @property
    def arm_command(self) -> str:
        return f"{self.prefix}arm"

    @property
    def grip_command(self) -> str:
        return f"{self.prefix}grip"


#: A grasp of a rigid object locks its pose in the jaws; a pinch of cloth holds one point and
#: leaves the cloth free to turn about it, as a real pinch of a thin towel does. Both are
#: mjswan's terms for "equality constraint": `weld` and `connect`.
GRASP_KINDS = ("weld", "connect")


def _child(parent: ET.Element, tag: str) -> ET.Element:
    """`parent`'s first `<tag>`, or a clear error: the robot file is ours, so it is a bug."""
    found = parent.find(tag)
    if found is None:
        raise ValueError(f"{ROBOT_XML.name} 里没有 <{tag}>")
    return found


def _prefix_names(node: ET.Element, prefix: str) -> None:
    for element in node.iter():
        if element.get("name"):
            element.set("name", prefix + element.get("name", ""))


def _numbers(values: Sequence[float]) -> str:
    return " ".join(f"{float(value):.6g}" for value in values)


def grasp_name(gripper: str, held: str) -> str:
    """What the constraint between a gripper body and a graspable body is called."""
    return f"grip_{gripper}_{held}"


#: The pairs of goal markers, faint for a goal the hand is on and amber for one it is not.
MARKERS: tuple[tuple[str, str], ...] = (("", "0.55 0.78 1.00 0.60"), ("_off", "1.00 0.68 0.10 0.95"))


def marker(name: str, shape: str, size: str, rgba: str) -> ET.Element:
    """What shows a goal: one see-through shape on a body of its own — no joint, no collision,
    no dynamics. It hangs under the arm's first link, which is what makes the engine's viewer
    keep drawing it as it moves (a body without a jointed ancestor is drawn once, where it
    starts). It starts far below the floor, where no camera set on the table will see it."""
    return ET.fromstring(
        f'<body name="{name}" pos="0 0 -50">'
        f'<geom name="{name}" type="{shape}" size="{size}" rgba="{rgba}" '
        f'contype="0" conaffinity="0" group="1" /></body>'
    )


def compose_scene(arms: Sequence[Arm], *, objects: str, grasps: Sequence[tuple[str, str, str]] = ()) -> str:
    """One MJCF: the scene's `objects` (worldbody elements), the arms, and one switched-off
    constraint per (gripper body, graspable body, `GRASP_KINDS`) that a grasp switches on."""
    robot = ET.parse(ROBOT_XML).getroot()
    scene = ET.Element("mujoco", model="robooh_arm_scene")
    ET.SubElement(scene, "compiler", angle="radian", autolimits="true")
    ET.SubElement(scene, "option", timestep="0.002", integrator="implicitfast", impratio="10")

    default = ET.SubElement(scene, "default")
    for robot_class in _child(robot, "default"):
        default.append(copy.deepcopy(robot_class))
    ET.SubElement(default, "default", {"class": "object"}).append(
        ET.Element(
            "geom",
            {"friction": "1.0 0.02 0.001", "solref": "0.008 1", "solimp": "0.95 0.99 0.001"},
        )
    )
    ET.SubElement(default, "default", {"class": "deco"}).append(
        ET.Element("geom", {"contype": "0", "conaffinity": "0"})
    )

    world = ET.SubElement(scene, "worldbody")
    for element in ET.fromstring(f"<worldbody>{objects}</worldbody>"):
        world.append(element)
    for arm in arms:
        mount = copy.deepcopy(_child(_child(robot, "worldbody"), "body"))
        _prefix_names(mount, arm.prefix)
        mount.set("pos", _numbers(arm.pos))
        mount.set("quat", _numbers((math.cos(arm.yaw / 2), 0.0, 0.0, math.sin(arm.yaw / 2))))
        world.append(mount)
        # Where the eye finds what the arm was asked for: a bead on the goal point and a short
        # capsule standing for the tool, in a faint pair for a goal the hand is on and an amber
        # pair for one it is not. The browser's `robooh_ik` places them every control step.
        link = _child(mount, "body")
        for suffix, colour in MARKERS:
            link.append(marker(f"{arm.prefix}ik_goal{suffix}", "sphere", "0.009", colour))
            link.append(marker(f"{arm.prefix}ik_tool{suffix}", "capsule", "0.003 0.035", colour))

    if grasps:
        equality = ET.SubElement(scene, "equality")
        for gripper, held, kind in grasps:
            attributes = {
                "name": grasp_name(gripper, held),
                "body1": gripper,
                "body2": held,
                "active": "false",
                "solref": "0.01 1",
            }
            if kind == "connect":
                # a point constraint needs its anchor written out, even as the origin
                attributes["anchor"] = "0 0 0"
            ET.SubElement(equality, kind, attributes)

    actuators = ET.SubElement(scene, "actuator")
    for arm in arms:
        for actuator in _child(robot, "actuator"):
            stamped = copy.deepcopy(actuator)
            stamped.set("name", arm.prefix + actuator.get("name", ""))
            stamped.set("joint", arm.prefix + actuator.get("joint", ""))
            actuators.append(stamped)
    return ET.tostring(scene, encoding="unicode")


# -- the scenes' own things -----------------------------------------------------------------------


def room(table_center: tuple[float, float], table_half: tuple[float, float]) -> str:
    """Floor, a table with four legs and two lights, under whatever else a scene adds."""
    cx, cy = table_center
    hx, hy = table_half
    corners = [
        (cx + sign_x * (hx - 0.02), cy + sign_y * (hy - 0.02))
        for sign_x, sign_y in ((-1, -1), (-1, 1), (1, -1), (1, 1))
    ]
    legs = "".join(
        f'<geom name="leg{index}" class="deco" type="box" pos="{x:.3f} {y:.3f} -0.45" '
        f'size="0.015 0.015 0.15" rgba="0.40 0.30 0.22 1"/>'
        for index, (x, y) in enumerate(corners)
    )
    return (
        '<light directional="true" pos="0.3 -0.5 0.9" dir="-0.25 0.45 -1" '
        'diffuse="0.75 0.75 0.75" specular="0.25 0.25 0.25" castshadow="true"/>'
        '<light directional="true" pos="-0.5 0.5 0.8" dir="0.45 -0.45 -1" diffuse="0.35 0.35 0.38"/>'
        '<geom name="floor" class="deco" type="plane" size="3 3 0.1" pos="0 0 -0.62" '
        'rgba="0.30 0.31 0.34 1"/>'
        f'<geom name="table_top" type="box" pos="{cx:.3f} {cy:.3f} {TABLE_Z - 0.01:.3f}" '
        f'size="{hx:.3f} {hy:.3f} 0.01" rgba="0.84 0.74 0.58 1"/>'
        f"{legs}"
    )


def pedestal(x: float, name: str = "pedestal") -> str:
    """What holds an arm `BASE_ABOVE_TABLE` above the table."""
    return (
        f'<geom name="{name}" class="deco" type="box" pos="{x:.3f} 0 {TABLE_Z / 2:.3f}" '
        f'size="0.035 0.035 {-TABLE_Z / 2:.3f}" rgba="0.35 0.36 0.40 1"/>'
    )


def cube_object() -> str:
    x, y = CUBE_START
    return (
        f'<body name="cube" pos="{x} {y} {TABLE_Z + CUBE_HALF + 0.0005:.4f}">'
        '<freejoint name="cube"/>'
        f'<geom name="cube" class="object" type="box" size="{CUBE_HALF} {CUBE_HALF} {CUBE_HALF}" '
        f'mass="{CUBE_MASS}" rgba="0.95 0.5 0.15 1"/></body>'
    )


def goal_object() -> str:
    """Where the cube belongs: a see-through plate on the table, and a site at the centre of
    where the cube will rest, for the termination and the observation to measure against."""
    x, y = GOAL
    return (
        f'<geom name="goal_plate" class="deco" type="box" pos="{x} {y} {TABLE_Z + 0.0007:.4f}" '
        f'size="0.045 0.045 0.0007" rgba="0.2 0.85 0.45 0.5"/>'
        f'<site name="goal" pos="{x} {y} {TABLE_Z + CUBE_HALF:.4f}" size="0.003" group="4" '
        'rgba="0.2 0.9 0.5 1"/>'
    )


def towel_object() -> str:
    """Three panels along x, the middle one white and the ends blue, joined at their bottom
    edges. The left panel carries the free joint, so the towel as a whole is `towel_1`."""
    half_x, half_y = PANEL[0] / 2, PANEL[1] / 2
    half_z = TOWEL_THICKNESS / 2
    colours = ("0.35 0.62 0.90 1", "0.93 0.93 0.95 1", "0.35 0.62 0.90 1")
    root: ET.Element | None = None
    parent: ET.Element | None = None
    for index in (1, 2, 3):
        body = ET.Element("body", {"name": f"towel_{index}", "pos": _numbers((PANEL[0], 0.0, 0.0))})
        if index == 1:
            ET.SubElement(body, "freejoint", {"name": "towel"})
        else:
            ET.SubElement(
                body,
                "joint",
                {
                    "name": f"slide_{index - 1}",
                    "type": "slide",
                    "axis": "0 0 1",
                    "range": f"0 {FOLD_SLIDE}",
                    "damping": "0.0005",
                },
            )
            ET.SubElement(
                body,
                "joint",
                {
                    "name": f"fold_{index - 1}",
                    "type": "hinge",
                    "axis": "0 1 0",
                    "pos": f"0 0 {-half_z:.4f}",
                    "damping": "0.002",
                },
            )
        ET.SubElement(
            body,
            "geom",
            {
                "name": f"towel_{index}",
                "class": "object",
                "type": "box",
                "pos": f"{half_x:.3f} 0 0",
                "size": f"{half_x:.3f} {half_y:.3f} {half_z:.4f}",
                "mass": str(PANEL_MASS),
                "rgba": colours[index - 1],
            },
        )
        if parent is None:
            root = body
        else:
            parent.append(body)
        parent = body
    assert root is not None
    root.set("pos", _numbers((-PANEL[0] * 1.5, 0.0, TABLE_Z + half_z + 0.001)))
    return ET.tostring(root, encoding="unicode")


# -- the MDP's terms ------------------------------------------------------------------------------


def ik_command(arm: Arm, grasp: dict[str, Any]) -> dict[str, Any]:
    """The Sim Host's `robooh_ik` term for one arm: what it aims, how fast, what it may pick up.

    `grasp` is {body: {"point": [x, y, z] in the body's frame, "radius": metres, "kind": …}}."""
    x, y, z, pitch = (REACH[key] for key in ("x", "y", "z", "pitch"))
    home_x, home_y, home_z, home_pitch = HOME_POSE
    inputs = [
        {
            "type": "slider",
            "name": "x",
            "label": "前后",
            "min": x[0],
            "max": x[1],
            "step": 0.005,
            "default": home_x,
        },
        {
            "type": "slider",
            "name": "y",
            "label": "左右",
            "min": y[0],
            "max": y[1],
            "step": 0.005,
            "default": home_y,
        },
        {
            "type": "slider",
            "name": "z",
            "label": "高度",
            "min": z[0],
            "max": z[1],
            "step": 0.005,
            "default": home_z,
        },
        {
            "type": "slider",
            "name": "pitch",
            "label": "俯仰角",
            "min": pitch[0],
            "max": pitch[1],
            "step": 1,
            "default": home_pitch,
        },
    ]
    return {
        "name": "robooh_ik",
        "site": arm.site,
        "joints": arm.joints,
        "gripper_joint": arm.gripper_joint,
        "base": arm.base,
        "home": list(HOME_POSE),
        "speed": IK_SPEED,
        "grasp": grasp,
        "ui": {"inputs": inputs},
    }


def gripper_command(arm: Arm) -> dict[str, Any]:
    return {
        "name": "UiCommand",
        "ui": {
            "inputs": [
                {
                    "type": "slider",
                    "name": "opening",
                    "label": "夹爪开合",
                    "min": 0,
                    "max": 1,
                    "step": 0.05,
                    "default": GRIPPER_HOME,
                }
            ]
        },
    }


def arm_actions(arm: Arm) -> dict[str, Any]:
    """Two `joint_position_command` terms: the arm's five servos read the IK term's targets,
    the jaw's servo reads the opening slider scaled into its joint range."""
    return {
        arm.arm_command: {
            "type": "joint_position_command",
            "command_name": arm.arm_command,
            "actuator_names": arm.joints,
        },
        f"{arm.prefix}gripper": {
            "type": "joint_position_command",
            "command_name": arm.grip_command,
            "actuator_names": [arm.gripper_joint],
            "scale": GRIPPER_SPAN,
            "offset": GRIPPER_CLOSED,
        },
    }


def reset_arm(arm: Arm) -> dict[str, Any]:
    """The reset event's entries putting one arm back home with the jaw open."""
    positions = {joint: [value, value] for joint, value in zip(arm.joints, HOME_JOINTS, strict=True)}
    positions[arm.gripper_joint] = [GRIPPER_CLOSED + GRIPPER_HOME * GRIPPER_SPAN] * 2
    return {
        "position": positions,
        "velocity": {joint: 0.0 for joint in arm.all_joints},
    }


def zero_policy(*, obs_dim: int, act_dim: int) -> bytes:
    """A policy that outputs nothing: the arm's commands carry the motion, so the network the
    engine insists on is a placeholder, the same for every observation."""
    # `weights` is one row per input, one column per output.
    return linear_tanh_model(
        input_name="actor", output_name="action", weights=[[0.0] * act_dim for _ in range(obs_dim)]
    )
