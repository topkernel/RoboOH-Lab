"""The SO-101 model as the backend composes it: what the robot file promises, and what the arm
can reach.

Without MuJoCo the file is checked against the module that reads it. With MuJoCo, two
measurements the module quotes are kept true: the home pose is where it says, and a vertical
tool only reaches the layer just above a table. Run those where MuJoCo is importable."""

from __future__ import annotations

import math
from xml.etree import ElementTree as ET

import pytest

from arm_control import ArmController, load, needs_mujoco, start_home
from robooh_lab.sim import so101


def bare_scene() -> str:
    """One arm on a floor: enough to measure what the model itself does."""
    floor = '<geom name="floor" class="deco" type="plane" size="1 1 0.1" pos="0 0 -0.62"/>'
    return so101.compose_scene([so101.Arm()], objects=floor)


def test_the_robot_file_is_what_the_module_describes() -> None:
    robot = ET.parse(so101.ROBOT_XML).getroot()
    joints = [joint.get("name") for joint in robot.find("worldbody").iter("joint")]
    assert joints == [*so101.ARM_JOINTS, so101.GRIPPER_JOINT]
    assert [actuator.get("joint") for actuator in robot.find("actuator").iter("position")] == joints
    # The primitives never collide: a grasp is a constraint the Sim Host toggles. Every geom
    # takes that from the `part` class, itself or through `link` and `motor`.
    assert {geom.get("class") for geom in robot.find("worldbody").iter("geom")} == {"part", "link", "motor"}
    part = robot.find("default/default[@class='part']/geom")
    assert (part.get("contype"), part.get("conaffinity")) == ("0", "0")


def test_the_towel_folds_along_its_bottom_edges() -> None:
    panels = list(ET.fromstring(so101.towel_object()).iter("body"))
    assert [panel.get("name") for panel in panels] == ["towel_1", "towel_2", "towel_3"]
    assert panels[0].find("freejoint").get("name") == "towel"
    half_thickness = so101.TOWEL_THICKNESS / 2
    for index, panel in enumerate(panels[1:], start=1):
        slide = panel.find(f"joint[@name='slide_{index}']")
        hinge = panel.find(f"joint[@name='fold_{index}']")
        assert slide is not None and hinge is not None
        # A crease at mid-thickness drives the panel's corner into the table as it turns.
        assert float(hinge.get("pos").split()[2]) == pytest.approx(-half_thickness)
        assert slide.get("range") == f"0 {so101.FOLD_SLIDE}"


def test_the_home_pose_is_where_the_scene_says() -> None:
    mujoco, np = needs_mujoco()
    model = load(bare_scene())
    data = mujoco.MjData(model)
    start_home(model, data, so101.Arm())
    site = model.site("pinch").id
    x, y, z, pitch = so101.HOME_POSE
    assert data.site_xpos[site] == pytest.approx([x, y, z], abs=2e-3)
    tool = data.site_xmat[site].reshape(3, 3)[:, 0]
    assert math.degrees(math.asin(-tool[2])) == pytest.approx(pitch, abs=1.0)


def test_a_vertical_tool_only_reaches_just_above_the_table() -> None:
    """The measurement the module quotes: pitch 90 lifts 2–4 cm, pitch 60 lifts 12–14."""
    mujoco, np = needs_mujoco()
    model = load(bare_scene())
    data = mujoco.MjData(model)
    arm = so101.Arm()
    start_home(model, data, arm)
    ctl = ArmController(model, data, arm, {})
    rng = np.random.default_rng(0)
    table = so101.TABLE_Z

    def reachable(pitch: float, height: float) -> bool:
        for _ in range(60):
            ctl.q = rng.uniform(ctl.lo, ctl.hi)
            ctl.aim([0.22, 0.0, table + height], pitch)
            for _ in range(60):
                ctl.pos, ctl.axis = ctl.goal_pos.copy(), ctl.goal_axis.copy()
                ctl.step(0.02, iterations=1)
            p, a = ctl.fk(ctl.q)
            tilted = math.degrees(math.acos(float(np.clip(a @ ctl.goal_axis, -1.0, 1.0))))
            if np.linalg.norm(p - ctl.goal_pos) < 0.003 and tilted < 2.0:
                return True
        return False

    assert reachable(90, 0.022) and not reachable(90, 0.07)
    assert reachable(60, 0.10) and not reachable(60, 0.15)
