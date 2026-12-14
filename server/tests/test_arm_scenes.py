"""The two ARM101 scene bundles: checked against themselves without MuJoCo, and rehearsed end
to end with it — the pick ends with the cube in the goal, the fold with both creases turned over.

A bundle is consistent when every name its manifest uses is in the model, and each command is
exactly as wide as the action term that reads it: mjswan silently drops the term otherwise.
Run the rehearsals where MuJoCo is importable."""

from __future__ import annotations

import io
import math
import zipfile
from xml.etree import ElementTree as ET

import pytest

from arm_control import ArmController, load, needs_mujoco, start_home
from robooh_lab.sim import arm_scenes, so101
from robooh_lab.sim.builder import zip_files
from robooh_lab.sim.onnx import decode_shape

ARM_BUNDLES = {"pick": arm_scenes.pick_build, "fold": arm_scenes.fold_build}
IK = "robooh_ik"


def scene_of(bundle) -> dict:
    return bundle.document["projects"][0]["scenes"][0]


def named(root: ET.Element, *tags: str) -> dict[tuple[str, str], ET.Element]:
    """Every named `<tag>` by (tag, name). MuJoCo keeps a namespace per element type — a body,
    a joint and an actuator may all be called `gripper` — so duplicates are counted per type."""
    entries = [
        (element.tag, element.get("name"), element)
        for tag in tags
        for element in root.iter(tag)
        if element.get("name")
    ]
    keys = [(tag, name) for tag, name, _ in entries]
    repeated = sorted(key for key in set(keys) if keys.count(key) > 1)
    assert not repeated, f"同一类型里重名：{repeated}"
    return {(tag, name): element for tag, name, element in entries}


def term_width(term: dict) -> int:
    """How many numbers an observation term contributes."""
    if term["name"] == "robooh_joint_state":
        return len(term.get("joints", [])) * (2 if term.get("joint_vel", True) else 1)
    per_body = {True: 3, "xy": 2, False: 0}[term.get("pos", True)] + (
        4 if term.get("quat") else 1 if term.get("yaw") else 0
    )
    return per_body * len(term.get("bodies", [])) + 3 * len(term.get("sites", []))


def value_inputs(command: dict) -> int:
    """How wide a `UiCommand`'s vector is: one per slider and checkbox, as mjswan builds it."""
    return sum(1 for entry in command["ui"]["inputs"] if entry["type"] in ("slider", "checkbox"))


@pytest.mark.parametrize("make", list(ARM_BUNDLES.values()), ids=list(ARM_BUNDLES))
def test_every_name_the_manifest_uses_is_in_the_model_once(make) -> None:
    bundle = make()
    scene = scene_of(bundle)
    mdp = scene["mdps"][0]
    root = ET.fromstring(bundle.mjz["scene.xml"])
    model = named(root, "joint", "body", "site", "position", "weld", "connect")
    joints = {name for tag, name in model if tag == "joint"}

    for policy in scene["policies"]:
        assert set(policy["policy_joint_names"]) <= joints
    for term in mdp["actions"].values():
        # mjswan matches these against MODEL joint names, among the actuated ones, and skips
        # the term unless the command is exactly as wide as the match.
        assert set(term["actuator_names"]) <= joints, term
        command = mdp["commands"][term["command_name"]]
        width = len(command["joints"]) if "joints" in command else value_inputs(command)
        assert width == len(term["actuator_names"]), term
    for group, command in mdp["commands"].items():
        if command["name"] != IK:
            continue
        assert ("site", command["site"]) in model and ("body", command["base"]) in model
        prefix = group.removesuffix("arm")
        gripper = prefix + so101.GRIPPER_BODY
        assert command["gripper_joint"] == prefix + so101.GRIPPER_JOINT
        for held, grasp in command["grasp"].items():
            constraint = model[
                ("weld" if grasp["kind"] == "weld" else "connect"), so101.grasp_name(gripper, held)
            ]
            assert constraint.tag == grasp["kind"] and constraint.get("active") == "false"
            assert (constraint.get("body1"), constraint.get("body2")) == (gripper, held)
        assert prefix + so101.GRIPPER_JOINT in command["joints"] + [command["gripper_joint"]]
    for term in mdp["observations"]["actor"]:
        assert set(term.get("joints", [])) <= joints
        assert all(("body", body) in model for body in term.get("bodies", []))
        assert all(("site", site) in model for site in term.get("sites", []))
    # One observation feeds the state tap each step; a second joint term must say it does not.
    fed = [
        term
        for term in mdp["observations"]["actor"]
        if term["name"] == "robooh_joint_state" and term.get("tap", True)
    ]
    assert len(fed) == 1


@pytest.mark.parametrize("make", list(ARM_BUNDLES.values()), ids=list(ARM_BUNDLES))
def test_the_policy_s_input_is_as_wide_as_the_observation(make) -> None:
    bundle = make()
    scene = scene_of(bundle)
    policy = scene["policies"][0]
    inputs, outputs = decode_shape(bundle.policies[policy["id"]])
    width = sum(term_width(term) for term in scene["mdps"][0]["observations"]["actor"])
    assert inputs == [1, width] == [1, bundle.build.scenes[0].policies[0].contract["obs_dim"]]
    assert outputs == [1, len(policy["policy_joint_names"])]


def test_the_archive_opens_on_its_entry_point() -> None:
    archive = zipfile.ZipFile(io.BytesIO(zip_files(arm_scenes.pick_build().mjz, first="scene.xml")))
    assert archive.namelist() == ["scene.xml"] and archive.testzip() is None


@pytest.mark.parametrize("name", list(ARM_BUNDLES), ids=list(ARM_BUNDLES))
def test_each_key_drives_an_input_the_scene_declares(name) -> None:
    bundle = ARM_BUNDLES[name]()
    commands = scene_of(bundle)["mdps"][0]["commands"]
    inputs = {
        f"{group}:{entry['name']}" for group, command in commands.items() for entry in command["ui"]["inputs"]
    }
    keys = bundle.build.scenes[0].controls
    assert keys, "a teleoperated scene with nothing bound to the keyboard"
    for key in keys:
        assert key.command in inputs, key
        assert (key.jog is None) != (key.toggle is None), key  # exactly one of the two
    assert any(key.toggle is not None for key in keys), "nothing opens or closes the gripper"
    if name == "fold":
        assert all(key.command.startswith("right_") for key in keys)  # the keyboard drives one arm

    # "→" moves the hand to the right of the view and W away from the viewer whichever way the arm
    # faces: the fold's right arm is turned round, so its own x and y run the other way.
    group = "arm" if name == "pick" else "right_arm"
    facing = {"pick": 1.0, "fold": -1.0}[name]
    rates = {(key.key, key.command): key.jog["rate"] for key in keys if key.jog}
    assert rates[("ArrowRight", f"{group}:x")] * facing > 0, "→ must move the hand to the right of the view"
    assert rates[("ArrowLeft", f"{group}:x")] * facing < 0
    assert rates[("KeyW", f"{group}:y")] * facing > 0, "W must move the hand away from the viewer"
    assert rates[("KeyS", f"{group}:y")] * facing < 0
    assert rates[("ArrowUp", f"{group}:z")] > 0 and rates[("KeyD", f"{group}:pitch")] > 0


def test_the_scenes_say_what_they_leave_out() -> None:
    for make in ARM_BUNDLES.values():
        scene = make().build.scenes[0]
        assert scene.simplifications and scene.collectible and scene.evaluable
        assert (
            scene.record["action_source"] == "ctrl"
            and scene.record["synthetic"]["script"] == scene.demo["script"]
        )


def test_the_pick_ends_with_the_cube_in_the_goal() -> None:
    mujoco, np = needs_mujoco()
    model = load(arm_scenes.pick_build)
    data = mujoco.MjData(model)
    arm = so101.Arm()
    start_home(model, data, arm)
    ctl = ArmController(model, data, arm, {"cube": {"point": (0, 0, 0), "radius": 0.038, "kind": "weld"}})
    cube = model.body("cube").id
    table = so101.TABLE_Z
    down = (0.0, 90), (0.016, 80), (0.046, 70), (0.078, 60)  # height above the grasp, tool pitch

    def run(seconds: float) -> None:
        for _ in range(round(seconds / so101.ARM_CONTROL_DT)):
            for _ in range(10):
                mujoco.mj_step(model, data)
            ctl.step(so101.ARM_CONTROL_DT)

    def swoop(x: float, y: float, up: bool) -> None:
        """The only way down the wrist allows: vertical within 2 cm of the table, tilting as it rises."""
        for rise, pitch in down if up else down[::-1]:
            ctl.aim([x, y, table + 0.022 + rise], pitch)
            run(1.3 if rise < 0.08 else 1.6)

    ctl.aim(so101.HOME_POSE[:3], so101.HOME_POSE[3])
    run(1.0)
    cx, cy = data.xpos[cube][:2]
    ctl.aim([cx, cy, table + 0.10], 60)
    run(2.0)
    swoop(cx, cy, up=False)
    assert np.linalg.norm(data.site_xpos[ctl.site] - np.array([cx, cy, table + 0.022])) < 0.01
    ctl.opening = 0.0
    run(0.8)
    assert ctl.holding == "cube"
    swoop(cx, cy, up=True)
    assert data.xpos[cube][2] > table + 0.08, "the cube did not come up with the hand"
    ctl.aim([so101.GOAL[0], so101.GOAL[1], table + 0.10], 60)
    run(2.4)
    over = np.array([so101.GOAL[0], so101.GOAL[1], table + 0.10])
    assert np.linalg.norm(data.site_xpos[ctl.site] - over) < 0.01, "the hand did not get over the goal"
    swoop(*so101.GOAL, up=False)
    ctl.opening = 0.9
    run(0.8)
    assert ctl.holding is None
    swoop(*so101.GOAL, up=True)
    final = data.xpos[cube]
    assert final[:2] == pytest.approx(so101.GOAL, abs=0.02)
    assert final[2] == pytest.approx(table + so101.CUBE_HALF, abs=0.005), "not resting on the table"


def test_the_tool_tilts_towards_where_the_hand_goes() -> None:
    """A wrist that only flexes falls centimetres short of whatever lies off its axis if the tool is
    kept tilting one fixed way: tilted towards the goal instead, the same points are reached."""
    mujoco, np = needs_mujoco()
    model = load(arm_scenes.pick_build)
    data = mujoco.MjData(model)
    arm = so101.Arm()
    start_home(model, data, arm)
    ctl = ArmController(model, data, arm, {})
    table = so101.TABLE_Z

    def reached(local, pitch_deg: float) -> None:
        ctl.aim(local, pitch_deg)
        for _ in range(round(3.0 / so101.ARM_CONTROL_DT)):
            for _ in range(10):
                mujoco.mj_step(model, data)
            ctl.step(so101.ARM_CONTROL_DT)
        assert np.linalg.norm(data.site_xpos[ctl.site] - np.array(local)) < 0.01, f"short of {local}"
        axis = data.site_xmat[ctl.site].reshape(3, 3)[:, 0]
        turn = math.acos(float(np.clip(axis @ ctl.goal_axis, -1.0, 1.0)))
        assert turn < 0.1, f"the tool is {math.degrees(turn):.0f} degrees off at {local}"

    ctl.aim(so101.HOME_POSE[:3], so101.HOME_POSE[3])
    for _ in range(50):
        mujoco.mj_step(model, data)
    # Eleven centimetres to either side, the height the cube is carried at: 3 cm short the other way.
    reached((0.21, 0.11, table + 0.10), 60)
    reached((0.21, -0.11, table + 0.10), 60)
    reached((0.21, 0.17, table + 0.10), 60)
    # And low over the table, steep: the way a thing is carried across it.
    reached((0.21, 0.11, table + 0.038), 80)


def test_where_the_tilt_cannot_be_had_the_hand_still_goes_where_it_was_put() -> None:
    """24 cm over the table with the tool pitched 60° is not to be had: the wrist does not bend so.
    The hand is to go there all the same, as near as the arm manages, and the direction is what
    gives — not, as it did before the direction error was capped, the hand rising past the point
    with the tool lying flat, 8.6 cm from where it was put."""
    mujoco, np = needs_mujoco()
    model = load(arm_scenes.pick_build)
    data = mujoco.MjData(model)
    arm = so101.Arm()
    start_home(model, data, arm)
    ctl = ArmController(model, data, arm, {})
    high = np.array([0.22, 0.0, so101.TABLE_Z + 0.24])
    ctl.aim(so101.HOME_POSE[:3], so101.HOME_POSE[3])
    for _ in range(100):
        mujoco.mj_step(model, data)
    ctl.aim(high, 60)
    for _ in range(round(3.0 / so101.ARM_CONTROL_DT)):
        for _ in range(10):
            mujoco.mj_step(model, data)
        ctl.step(so101.ARM_CONTROL_DT)
    assert np.linalg.norm(data.site_xpos[ctl.site] - high) < 0.04
    # And the direction is not forgotten: the tool turned most of the way it could.
    axis = data.site_xmat[ctl.site].reshape(3, 3)[:, 0]
    assert axis @ ctl.goal_axis > math.cos(math.radians(50))


def test_the_fold_ends_with_both_creases_turned_over() -> None:
    mujoco, np = needs_mujoco()
    model = load(arm_scenes.fold_build)
    data = mujoco.MjData(model)
    left = so101.Arm("left_", (-0.26, 0.0, 0.0), 0.0)
    right = so101.Arm("right_", (0.26, 0.0, 0.0), math.pi)
    start_home(model, data, left, right)
    reach = so101.PANEL[0] - 0.014
    right_grasp = {"towel_3": {"point": (reach, 0, 0), "radius": 0.03, "kind": "connect"}}
    left_grasp = {"towel_1": {"point": (0.014, 0, 0), "radius": 0.03, "kind": "connect"}}
    R = ArmController(model, data, right, right_grasp)
    L = ArmController(model, data, left, left_grasp)
    table = so101.TABLE_Z

    def run(seconds: float) -> None:
        for _ in range(round(seconds / so101.ARM_CONTROL_DT)):
            for _ in range(10):
                mujoco.mj_step(model, data)
            R.step(so101.ARM_CONTROL_DT)
            L.step(so101.ARM_CONTROL_DT)

    def creases() -> tuple[float, float]:
        return tuple(float(data.qpos[model.jnt_qposadr[model.joint(j).id]]) for j in ("fold_1", "fold_2"))  # type: ignore[return-value]

    def carry(ctl: ArmController, side: int, angles: tuple[float, ...]) -> None:
        """The pinched edge over its crease at world x = side * PANEL/2: a half circle in y = 0."""
        for angle in angles:
            world_x = side * (so101.PANEL[0] / 2 + reach * math.cos(angle))
            local_x = world_x + 0.26 if ctl is L else 0.26 - world_x
            z = table + 0.006 + reach * math.sin(angle) + 0.014 * (1 - math.cos(angle)) / 2
            ctl.aim([local_x, 0.0, z], 90 if z < table + 0.03 else 80 if z < table + 0.06 else 70)
            run(1.5)

    for ctl in (R, L):
        ctl.aim(so101.HOME_POSE[:3], so101.HOME_POSE[3])
    run(1.0)
    R.aim([0.154, 0.0, table + 0.07], 75)
    run(2.2)
    carry(R, +1, (0.9, 0.45, 0.0))
    R.opening = 0.0
    run(0.8)
    assert R.holding == "towel_3"
    carry(R, +1, (0.5, 1.0, 1.57, 2.1, 2.6, 3.0))
    R.opening = 0.9
    run(1.2)
    assert creases()[1] == pytest.approx(-math.pi, abs=0.5)
    R.aim([0.286, 0.0, table + 0.10], 60)
    run(1.8)
    L.aim([0.154, 0.0, table + 0.07], 75)
    run(2.4)
    carry(L, -1, (0.9, 0.45, 0.0))
    L.opening = 0.0
    run(0.8)
    assert L.holding == "towel_1"
    carry(L, -1, (0.5, 1.0, 1.57, 2.1, 2.6, 3.0))
    L.opening = 0.9
    run(1.2)
    assert creases() == pytest.approx((-math.pi, -math.pi), abs=0.5)
