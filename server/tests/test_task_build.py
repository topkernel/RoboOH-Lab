"""Building a scene bundle from a reinforcement-learning task with mjswan's Builder.

The Builder itself is not run here (it needs the task's environment); what is checked is
everything around it — the script and spec written for it, the script's own checks run against a
model of the test's own, what is done with what it leaves, and what the page is told about the
result. The manifest fragments are the ones a real build of `jumper.tripod` wrote;
`task_build_stand_in.py` answers in the Builder's place.
"""

from __future__ import annotations

import json
import os
import stat
import subprocess
import sys
import zipfile
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import pytest

from conftest import make_settings
from robooh_lab.checkpoints import Checkpoint
from robooh_lab.jobs.executor import PlanError
from robooh_lab.jobs.models import SimBuildConfig
from robooh_lab.settings import Settings
from robooh_lab.sim import SimService
from robooh_lab.sim.models import SceneMeta
from robooh_lab.sim.service import SimError
from robooh_lab.sim.task_build import (
    COMMAND_BINDINGS,
    NEEDS_ENVIRONMENT,
    SCRIPT_NAME,
    SPEC_NAME,
    TaskBuild,
    TaskImport,
    ensure_overlay,
    finish_bundle,
    policy_contract,
    scene_metadata,
    task_body,
    write_stage,
)
from task_build_stand_in import ALL_JOINTS, DRIVEN, REFUSAL, REPORT, WARNINGS, write_bundle
from task_build_stand_in import MDP as TRIPOD_MDP

TRIPOD_ENTRY = {
    "scene_id": "jumper_tripod",
    "project_id": "RoboOH-Lab",
    "name": "jumper.tripod",
    "control_dt": 0.02,
    "policies": [{"id": "trained", "name": "trained", "default": True, "mdp": "trained"}],
}
JUMPER = {"id": "jumper", "name": "跳跳（Jumper）"}


def jumper_import(**overrides: Any) -> TaskImport:
    fields: dict[str, Any] = {
        "build_id": "showcase_jumper_tripod",
        "name": "跳跳 · 三足步态",
        "task": "jumper.tripod",
        "python": "python",
        "scene": SceneMeta(
            id="", name="", classification={"lessons": [], "paradigms": ["rl"], "body": JUMPER}
        ),
    }
    return TaskImport(**{**fields, **overrides})


def make_fake_python(tmp_path: Path) -> str:
    """An interpreter standing in for the task's environment: whatever it is asked to run, it
    runs the stand-in."""
    stub = Path(__file__).with_name("task_build_stand_in.py").resolve()
    exe = tmp_path / "python"
    exe.write_text(f'#!/bin/sh\nexec "{sys.executable}" "{stub}" "$@"\n')
    exe.chmod(exe.stat().st_mode | stat.S_IXUSR)
    return str(exe)


def no_uv(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("robooh_lab.sim.task_build.shutil.which", lambda name: None)


# -- what is written for the Builder -----------------------------------------------------------


def test_the_spec_names_the_task_and_where_it_is_read_from(tmp_path: Path) -> None:
    build = TaskBuild(task="jumper.tripod", repo=tmp_path / "jumper", policy=tmp_path / "p.onnx")
    spec = build.spec(output=tmp_path / "out", overlay=tmp_path / "overlay")
    assert spec["task"] == "jumper.tripod"
    assert spec["repo"] == str(tmp_path / "jumper")
    assert spec["policy"] == str(tmp_path / "p.onnx")
    assert spec["output"] == str(tmp_path / "out")
    assert spec["bindings"] == COMMAND_BINDINGS
    # A task of mjlab's own registry: nothing added to the path, nothing to replay yet.
    # Absolute, wherever the backend was started from: the script runs from the task's directory.
    relative = TaskBuild(task="jumper.tripod", repo=Path("checkout/jumper"), policy=Path("p.onnx"))
    spec = relative.spec(output=Path("out"), overlay=None)
    assert Path(spec["repo"]).is_absolute() and Path(spec["policy"]) == Path("p.onnx").resolve()
    assert Path(spec["output"]) == Path("out").resolve()
    bare = TaskBuild(task="Mjlab-Cartpole-Balance").spec(output=tmp_path / "out", overlay=None)
    assert bare["repo"] is None and bare["policy"] is None and bare["overlay"] is None


def test_the_script_is_written_where_it_runs_and_takes_the_spec_path(tmp_path: Path) -> None:
    argv = write_stage(tmp_path / "work", {"task": "jumper.tripod", "output": str(tmp_path)})
    assert argv == [str(tmp_path / "work" / SCRIPT_NAME), str(tmp_path / "work" / SPEC_NAME)]
    script = Path(argv[0]).read_text(encoding="utf-8")
    compile(script, SCRIPT_NAME, "exec")  # Python, or the build would fail before it began
    assert json.loads(Path(argv[1]).read_text(encoding="utf-8"))["output"] == str(tmp_path)
    # The task's replay config, and the overlay last on the path.
    assert 'load_env_cfg(spec["task"], play=True)' in script
    assert script.index('sys.path.append(spec["overlay"])') < script.index("import mjswan")


def test_a_finished_bundle_has_no_viewer_and_holds_its_episode(tmp_path: Path) -> None:
    write_bundle(tmp_path, "jumper.tripod", "RoboOH-Lab", policy=True)
    (tmp_path / "LICENSE").write_text("Apache-2.0")
    document = finish_bundle(tmp_path)
    assert not (tmp_path / "assets").exists() and not (tmp_path / "index.html").exists()
    assert (tmp_path / "LICENSE").is_file()
    scene = document["projects"][0]["scenes"][0]
    assert scene["term_defaults"]["terminations"] == {
        "time_out": {"on_fire": "freeze"},
        "fell_over": {"on_fire": "freeze"},
    }


def test_finish_bundle_without_a_document_is_empty(tmp_path: Path) -> None:
    assert finish_bundle(tmp_path) == {}
    (tmp_path / "manifest.json").write_text("{not json")
    assert finish_bundle(tmp_path) == {}


# -- what the page is told ---------------------------------------------------------------------


def test_the_contract_counts_every_frame_of_a_history() -> None:
    contract = policy_contract(TRIPOD_MDP, 0.02)
    # 3 + 3 + 20×5 + 20×5 + 20×5 + 3 + 20×5 + 2: the width of the trained network's input.
    assert contract["obs_dim"] == 411
    assert contract["act_dim"] == 20
    assert contract["control_hz"] == 50
    assert [term["name"] for term in contract["observations"]] == [
        "base_ang_vel",
        "projected_gravity",
        "joint_pos",
        "joint_vel",
        "actions",
        "command",
        "actuator_force",
        "gait_phase",
    ]
    assert contract["observations"][2]["history_length"] == 5
    assert contract["actions"]["joint_pos"] == {
        "type": "joint_position",
        "use_default_offset": True,
        "actuators": 20,
        "scale": [0.25],
    }
    assert contract["commands"]["twist"]["resampling_time_range"] == [3.0, 8.0]
    assert [event["name"] for event in contract["events"]] == ["reset_base", "foot_friction", "encoder_bias"]
    assert [term["name"] for term in contract["terminations"]] == ["time_out", "fell_over"]
    assert contract["terminations"][1]["params"] == {"limit_angle": 0.8726646259971648}
    # The torque law traced from the task's own servo, which the browser runs in the action's place.
    assert contract["actuators"] == {
        "ServoCurveActuator_0": {
            "func": "tasks.jumper.common.actuator:ServoCurveActuator",
            "doc": "PD torque clipped to the servo's measured torque-speed curve.",
            "joints": 22,
        }
    }
    # How long an episode runs, how the scene steps and what encoder bias it fixed are the
    # build's to say, not the document's.
    assert contract["episode_length_s"] is None and contract["physics"] is None
    assert contract["encoder_bias"] is None
    reported = policy_contract(TRIPOD_MDP, 0.02, REPORT)
    assert reported["episode_length_s"] == 20.0
    assert reported["physics"] == {
        "timestep": 0.005,
        "substeps": 4,
        "integrator": "implicitfast",
        "solver": "newton",
        "iterations": 10,
    }
    assert reported["encoder_bias"] == {"range": [-0.015, 0.015], "joints": 20}


def test_a_hand_written_termination_is_listed_by_name() -> None:
    mdp = {
        "actions": {"joint_pos": {"type": "joint_position", "scale": 0.5}},
        "terminations": {"fallen": {}},
    }
    contract = policy_contract(mdp, None)
    assert contract["terminations"] == [{"name": "fallen"}]
    assert contract["actions"]["joint_pos"]["scale"] == 0.5
    assert contract["act_dim"] == 0 and contract["control_hz"] is None


def test_scene_metadata_takes_ids_and_policies_from_the_build() -> None:
    template = SceneMeta(
        id="ignored",
        name="跳跳 · 三足步态",
        category="RL 运控",
        classification={"lessons": [], "paradigms": ["rl"], "body": JUMPER},
        terminations={"fell_over": "摔倒"},
    )
    meta = scene_metadata(TRIPOD_ENTRY, [TRIPOD_MDP], template, {"kind": "task"})
    assert (meta.id, meta.project_id, meta.name) == ("jumper_tripod", "RoboOH-Lab", "跳跳 · 三足步态")
    assert meta.control_hz == 50 and meta.default_policy == "trained" and meta.evaluable
    assert [p.name for p in meta.policies] == ["trained"]
    assert meta.policies[0].contract["obs_dim"] == 411
    assert meta.terminations == {"fell_over": "摔倒"}
    # With no name of its own to give, the scene goes by what the build calls it.
    plain = scene_metadata(TRIPOD_ENTRY, [], SceneMeta(id="", name=""), {})
    assert plain.name == "jumper.tripod" and plain.policies[0].contract == {}


def test_a_task_names_its_robot_by_its_family() -> None:
    assert task_body("jumper.tripod") == JUMPER
    assert task_body("unitree_go1.flat") == {"id": "unitree_go1", "name": "unitree_go1"}
    assert task_body("microduck.walk", "MicroDuck")["name"] == "MicroDuck"


# -- the script's own checks, run as they are ------------------------------------------------

#: Two joints on a body: `a` has an actuator that turns what is written to it straight into
#: force (what the robot's file gives every joint), `b` one MuJoCo drives by position.
TWO_JOINTS = """<mujoco>
  {option}
  <worldbody>
    <body name="robot" pos="0 0 1">
      <joint name="a" type="hinge"/>
      <geom type="sphere" size="0.1" mass="1"/>
      <body name="l2" pos="0 0.2 0">
        <joint name="b" type="hinge"/>
        <geom type="sphere" size="0.1" mass="1"/>
      </body>
    </body>
  </worldbody>
  <actuator>
    <general
      name="a" joint="a" ctrllimited="true" ctrlrange="-1 1"
      forcelimited="true" forcerange="-1 1"/>
    <position name="b" joint="b" kp="10"/>
  </actuator>
</mujoco>
"""
TRAINED_OPTION = '<option timestep="0.005" integrator="implicitfast" iterations="10"/>'


def script_checks(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> dict[str, Any]:
    """The script's check functions, run as they are written: everything above
    `NEEDS_ENVIRONMENT` is the standard library's alone, so needs no task environment."""
    _, spec_path = write_stage(tmp_path / "work", {"task": "jumper.tripod", "output": str(tmp_path / "out")})
    script = (tmp_path / "work" / SCRIPT_NAME).read_text(encoding="utf-8")
    head, marker, rest = script.partition(NEEDS_ENVIRONMENT)
    assert marker and rest.strip(), "the line divides the script, and something follows it"
    assert "import onnx" not in head and "import mjswan" not in head
    monkeypatch.setattr(sys, "argv", [SCRIPT_NAME, spec_path])
    namespace: dict[str, Any] = {"__name__": "task_build_checks"}
    exec(compile(head, SCRIPT_NAME, "exec"), namespace)  # noqa: S102 — the script under test
    return namespace


def test_the_joints_a_policy_drives_are_named_as_the_model_names_them(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    driven = script_checks(tmp_path, monkeypatch)["driven_joints"]
    joint_names = [joint.removeprefix("robot/") for joint in ALL_JOINTS]
    leg = SimpleNamespace(entity_name="robot", actuator_names=[".*_J[0-3]_joint"], preserve_order=False)
    # The task's action term: the leg joints in joint order, the grippers left out, each with
    # the entity's prefix — the way the Builder named the law's joints.
    assert driven(SimpleNamespace(actions={"joint_pos": leg}), joint_names) == DRIVEN
    # The same, said through the config object's own `terms`.
    assert driven(SimpleNamespace(actions=SimpleNamespace(terms={"joint_pos": leg})), joint_names) == DRIVEN
    # Names that already carry the prefix are not given a second one.
    assert driven(SimpleNamespace(actions={"joint_pos": leg}), ALL_JOINTS) == DRIVEN
    # A term that keeps the order it listed its actuators in is taken in that order.
    listed = SimpleNamespace(
        entity_name="robot", actuator_names=["LF_J3_joint", "LF_J0_joint"], preserve_order=True
    )
    assert driven(SimpleNamespace(actions={"joint_pos": listed}), joint_names) == [
        "robot/LF_J3_joint",
        "robot/LF_J0_joint",
    ]
    # With no entity to prefix, the names stand as they are; a joint two terms name is driven once.
    bare = SimpleNamespace(actuator_names=["LF_J[01]_joint"])
    both = SimpleNamespace(actions={"first": bare, "second": bare})
    assert driven(both, joint_names) == ["LF_J0_joint", "LF_J1_joint"]


def test_a_joint_target_with_nothing_to_turn_it_into_torque_is_found(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    mujoco = pytest.importorskip("mujoco")
    undriven = script_checks(tmp_path, monkeypatch)["undriven"]
    mj = mujoco.MjModel.from_xml_string(TWO_JOINTS.format(option=""))

    def scene(actions: dict, laws: dict | None = None) -> dict:
        return {"mdps": [{"actions": actions, "actuators": laws or {}}]}

    target = {"type": "joint_position", "actuator_names": ["a"]}
    # How the unfaithful bundle came out: the servo's law was never traced, and MuJoCo's
    # actuator on the joint turns the target itself into force.
    assert undriven(scene({"joint_pos": target}), mj) == ["joint_pos（a）"]
    # With the task's own law traced over the joint, the browser drives it as the task did.
    assert undriven(scene({"joint_pos": target}, {"ServoCurveActuator_0": {"joints": ["a", "b"]}}), mj) == []
    # An action with a PD of its own needs no law behind it.
    assert undriven(scene({"joint_pos": {**target, "stiffness": 40.0}}), mj) == []
    # A joint MuJoCo itself drives by position is driven the same way in a browser.
    assert undriven(scene({"joint_pos": {**target, "actuator_names": ["b"]}}), mj) == []
    # A term that names no actuators means every one of them.
    assert undriven(scene({"joint_pos": {"type": "joint_position"}}), mj) == ["joint_pos（a）"]
    # Force is what such an actuator is for.
    assert undriven(scene({"joint_pos": {"type": "torque", "actuator_names": ["a"]}}), mj) == []


def test_a_bundle_that_steps_differently_from_its_task_is_named(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    mujoco = pytest.importorskip("mujoco")
    checks = script_checks(tmp_path, monkeypatch)
    wanted = SimpleNamespace(timestep=0.005, integrator="implicitfast", solver="newton", iterations=10)
    # A scene left on MuJoCo's defaults: 0.002 s Euler steps, ten of them to a control step.
    stepped = checks["physics_of"](mujoco.MjModel.from_xml_string(TWO_JOINTS.format(option="")), 0.02)
    assert stepped == {
        "timestep": 0.002,
        "substeps": 10,
        "integrator": "euler",
        "solver": "newton",
        "iterations": 100,
    }
    assert checks["differs"](stepped, wanted, 4) == {
        "timestep": (0.002, 0.005),
        "substeps": (10, 4),
        "integrator": ("euler", "implicitfast"),
        "iterations": (100, 10),
    }
    # The task's own physics: four 0.005 s steps of `implicitfast` to a control step.
    stepped = checks["physics_of"](
        mujoco.MjModel.from_xml_string(TWO_JOINTS.format(option=TRAINED_OPTION)), 0.02
    )
    assert (stepped["timestep"], stepped["substeps"], stepped["integrator"]) == (0.005, 4, "implicitfast")
    assert checks["differs"](stepped, wanted, 4) == {}
    # A task that says nothing of its physics, or leaves a field to MuJoCo, contradicts nothing.
    assert checks["differs"](stepped, None, None) == {}
    assert checks["differs"](stepped, SimpleNamespace(solver="auto"), None) == {}


def test_the_built_bundles_are_read_back(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    pytest.importorskip("mujoco")
    scenes_in = script_checks(tmp_path, monkeypatch)["scenes_in"]
    bundle = tmp_path / "out" / "robooh-lab" / "jumper_tripod" / "scene.mjz"
    bundle.parent.mkdir(parents=True)
    with zipfile.ZipFile(bundle, "w") as archive:
        archive.writestr("scene.xml", TWO_JOINTS.format(option=TRAINED_OPTION))
        archive.writestr("meshes/leg.stl", "")
    document = {
        "projects": [
            {
                "id": "robooh-lab",
                "scenes": [{"id": "jumper_tripod", "control_dt": 0.02}, {"id": "not_built"}],
            }
        ]
    }
    # Only a scene whose bundle is there is read; the model is the one the browser will load.
    [(scene, mj)] = list(scenes_in(document, tmp_path / "out"))
    assert scene["id"] == "jumper_tripod" and mj.nu == 2 and mj.opt.timestep == pytest.approx(0.005)


def test_the_encoder_bias_is_drawn_once_from_the_task_and_the_policy(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    drawn = script_checks(tmp_path, monkeypatch)["encoder_bias"]
    task = SimpleNamespace(events={"encoder_bias": SimpleNamespace(params={"bias_range": (-0.015, 0.015)})})
    bias = drawn(task, DRIVEN, b"the policy's bytes")
    assert bias["range"] == [-0.015, 0.015] and len(bias["values"]) == 20
    assert all(-0.015 <= value <= 0.015 for value in bias["values"])
    # However often it is rebuilt, a policy gets the bias it got; another policy gets another.
    assert drawn(task, DRIVEN, b"the policy's bytes") == bias
    assert drawn(task, DRIVEN, b"another policy's bytes")["values"] != bias["values"]
    # A task that biases no encoder has none drawn for it.
    assert drawn(SimpleNamespace(events={}), DRIVEN, b"the policy's bytes") is None
    assert drawn(SimpleNamespace(), DRIVEN, b"the policy's bytes") is None


# -- the overlay -------------------------------------------------------------------------------


def fake_uv(calls: Path, *, fail: bool = False) -> str:
    """A `uv` that makes its target look like a directory mjswan was installed into."""
    script = calls.with_name("uv")
    script.write_text(
        "#!/bin/sh\n"
        'target=""\n'
        'while [ $# -gt 0 ]; do if [ "$1" = "--target" ]; then target="$2"; fi; shift; done\n'
        'echo called >> "$0.calls"\n'
        + ("exit 2\n" if fail else "")
        + 'mkdir -p "$target/mjswan" "$target/mjswan-0.14.0.dist-info"\n'
        'touch "$target/mjswan/__init__.py"\n'
    )
    script.chmod(script.stat().st_mode | stat.S_IXUSR)
    return str(script)


async def test_mjswan_is_installed_once_into_a_directory_of_the_labs_own(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    uv = fake_uv(tmp_path / "calls")
    monkeypatch.setattr("robooh_lab.sim.task_build.shutil.which", lambda name: uv if name == "uv" else None)
    overlay = tmp_path / "data" / "toolchains" / "mjswan-py"
    assert await ensure_overlay(overlay, "/env/bin/python") == overlay
    assert (overlay / "mjswan" / "__init__.py").is_file()
    assert not overlay.with_name(overlay.name + ".tmp").exists()
    assert await ensure_overlay(overlay, "/env/bin/python") == overlay
    assert (tmp_path / "uv.calls").read_text().count("called") == 1


async def test_without_uv_or_without_the_index_there_is_no_overlay(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("robooh_lab.sim.task_build.shutil.which", lambda name: None)
    assert await ensure_overlay(tmp_path / "o", "/env/bin/python") is None
    uv = fake_uv(tmp_path / "calls", fail=True)
    monkeypatch.setattr("robooh_lab.sim.task_build.shutil.which", lambda name: uv if name == "uv" else None)
    assert await ensure_overlay(tmp_path / "o", "/env/bin/python") is None
    assert not list(tmp_path.glob("o.tmp*"))


# -- the whole import, against the stand-in ----------------------------------------------------


async def test_a_task_becomes_a_bundle_the_registry_lists(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    no_uv(monkeypatch)
    sim = SimService(make_settings(tmp_path))
    policy = tmp_path / "policy.onnx"
    policy.write_bytes(b"onnx")
    repo = tmp_path / "jumper"
    repo.mkdir()
    build = await sim.import_task(jumper_import(python=make_fake_python(tmp_path), policy=policy, repo=repo))

    assert build.id == "showcase_jumper_tripod" and build.kind == "mjswan"
    assert sim.get("showcase_jumper_tripod") == build
    bundle = sim.build_dir("showcase_jumper_tripod")
    assert (bundle / "robooh-lab" / "jumper_tripod" / "policy" / "trained.onnx").read_bytes() == b"onnx"
    assert not (bundle / "assets").exists()
    saved = json.loads((bundle / "robooh.json").read_text(encoding="utf-8"))
    scene = saved["scenes"][0]
    # A bundle of one scene carries the bundle's name.
    assert (scene["id"], scene["name"], scene["control_hz"]) == ("jumper_tripod", "跳跳 · 三足步态", 50.0)
    assert scene["classification"] == {"lessons": [], "paradigms": ["rl"], "body": JUMPER}
    contract = scene["policies"][0]["contract"]
    assert contract["obs_dim"] == 411
    # What the build read back of its bundle, for the page: episodes as the training ones ran.
    assert contract["episode_length_s"] == 20.0
    assert (
        contract["physics"]["substeps"] == 4 and contract["actuators"]["ServoCurveActuator_0"]["joints"] == 22
    )
    assert contract["encoder_bias"] == {"range": [-0.015, 0.015], "joints": 20}
    # Provenance names the files, not where they are on this machine: the bundle is served.
    source = scene["policies"][0]["source"]
    assert source["kind"] == "task" and source["policy"] == "policy.onnx" and source["repo"] == "jumper"
    assert scene["source"]["task"] == "jumper.tripod" and "notes" not in scene["source"]
    assert str(policy) not in json.dumps(saved)
    held = sim.document("showcase_jumper_tripod")["projects"][0]["scenes"][0]["term_defaults"]
    assert held["terminations"]["fell_over"] == {"on_fire": "freeze"}
    # It ran from the checkout, without opening a browser, and what ran is kept by the bundle.
    ran = json.loads((bundle / "ran.json").read_text(encoding="utf-8"))
    assert ran == {"cwd": str(repo), "launch": "1"}
    assert (sim.builds_dir / "showcase_jumper_tripod.build" / SCRIPT_NAME).is_file()


async def test_what_the_builder_warned_is_kept_with_the_bundle(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    no_uv(monkeypatch)
    monkeypatch.setenv("STAND_IN_WARN", "1")
    sim = SimService(make_settings(tmp_path))
    policy = tmp_path / "policy.onnx"
    policy.write_bytes(b"onnx")
    build = await sim.import_task(jumper_import(python=make_fake_python(tmp_path), policy=policy))
    # The same warning from three places is kept once, from the first place that warned it.
    notes = [f"{where}: {text}" for where, text in WARNINGS[:1] + WARNINGS[2:3]]
    assert build.source["notes"] == notes
    assert build.scenes[0].source["notes"] == notes and build.scenes[0].policies[0].source["notes"] == notes


async def test_importing_again_replaces_the_bundle_and_a_failure_keeps_the_old_one(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    no_uv(monkeypatch)
    sim = SimService(make_settings(tmp_path))
    python = make_fake_python(tmp_path)
    first = await sim.import_task(jumper_import(python=python, name="第一次"))
    assert sim.get(first.id).name == "第一次"
    await sim.import_task(jumper_import(python=python, name="第二次"))
    assert sim.get(first.id).name == "第二次"
    assert [p.name for p in sim.builds_dir.iterdir() if p.name.endswith(".tmp")] == []

    monkeypatch.setenv("STAND_IN_FAIL", "1")
    with pytest.raises(SimError) as failed:
        await sim.import_task(jumper_import(python=python, name="第三次"))
    assert failed.value.code == "task_build_failed"
    assert "StridedHistory" in failed.value.reason
    assert sim.get(first.id).name == "第二次"
    assert not (sim.builds_dir / "showcase_jumper_tripod.tmp").exists()

    # A build that stops on its own check says why, in its own words rather than a traceback's.
    monkeypatch.delenv("STAND_IN_FAIL")
    monkeypatch.setenv("STAND_IN_REFUSE", "1")
    with pytest.raises(SimError) as refused:
        await sim.import_task(jumper_import(python=python, name="第四次"))
    assert refused.value.reason == f"mjswan 没能从任务「jumper.tripod」构建场景包：{REFUSAL}"
    assert sim.get(first.id).name == "第二次"


async def test_an_import_needs_an_interpreter_and_the_files_it_names(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    no_uv(monkeypatch)
    sim = SimService(make_settings(tmp_path))
    with pytest.raises(SimError) as no_python:
        await sim.import_task(jumper_import(python=None))
    assert no_python.value.code == "no_python"
    with pytest.raises(SimError) as no_policy:
        await sim.import_task(jumper_import(python="python", policy=tmp_path / "missing.onnx"))
    assert no_policy.value.code == "policy_not_found"
    with pytest.raises(SimError) as no_repo:
        await sim.import_task(jumper_import(python="python", repo=tmp_path / "nowhere"))
    assert no_repo.value.code == "task_repo_not_found"
    with pytest.raises(SimError) as bad_id:
        await sim.import_task(jumper_import(python="python", build_id="../elsewhere"))
    assert bad_id.value.code == "invalid_build_id"


# -- the replay-build job ----------------------------------------------------------------------


class FakeToolchain:
    def __init__(self, python: str | None) -> None:
        self._python = python

    async def locate(self) -> Any:
        from robooh_lab.toolchains import Location

        return (
            Location(ok=True, root=Path("/env")) if self._python else Location(ok=False, reason="环境不存在")
        )

    def python(self) -> str | None:
        return self._python

    async def env(self) -> dict[str, str]:
        return dict(os.environ)


class FakeCheckpoints:
    def __init__(self, onnx: str | None) -> None:
        self._onnx = onnx

    async def get(self, checkpoint_id: str) -> Checkpoint:
        return Checkpoint(
            id=checkpoint_id,
            job_id="job_1",
            job_title="强化学习 · jumper.tripod",
            paradigm="rl",
            step=150,
            path="/data/model_150.pt",
            weights="/data/model_150.pt",
            onnx=self._onnx,
            task="jumper.tripod",
            replay={"supported": True},
        )


def make_executor(
    data: Path, *, python: str | None = "/env/bin/python", onnx: str | None = "/data/a.onnx"
) -> Any:
    from robooh_lab.sim.mjswan_build import SimBuildExecutor
    from robooh_lab.toolchains import ToolchainRegistry

    settings: Settings = make_settings(data)
    registry = ToolchainRegistry({})
    registry.items["mjswan"] = FakeToolchain(python)  # type: ignore[assignment]
    executor = SimBuildExecutor(settings, registry, SimService(settings))
    executor.checkpoints = FakeCheckpoints(onnx)  # type: ignore[assignment]
    return executor


def replay_config(**overrides: Any) -> dict[str, Any]:
    return SimBuildConfig(checkpoint_id="job_1-150", **overrides).model_dump()


async def test_the_replay_job_builds_the_checkpoint_in_its_task(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    no_uv(monkeypatch)
    monkeypatch.setenv("STAND_IN_WARN", "1")
    executor = make_executor(tmp_path)
    cfg = replay_config(repo=str(tmp_path / "jumper"))
    (tmp_path / "jumper").mkdir()
    job_dir = tmp_path / "jobs" / "build_1"
    stage = (await executor.plan("build_1", cfg, job_dir))[0]
    assert stage.env["MJSWAN_NO_LAUNCH"] == "1"
    assert stage.argv[0] == "/env/bin/python"
    spec = json.loads(Path(stage.argv[2]).read_text(encoding="utf-8"))
    assert spec["task"] == "jumper.tripod" and spec["policy"] == "/data/a.onnx"
    assert spec["repo"] == str(tmp_path / "jumper") and spec["base_path"] == "/sim/build_1/"
    assert stage.cwd == tmp_path / "jumper"

    # The stage, run as the job manager would run it — its output parsed as the manager parses
    # it — and then described for the page.
    stage.argv[0] = make_fake_python(tmp_path)
    state = executor.create_state(cfg)
    run = subprocess.run(
        stage.argv, cwd=stage.cwd, env={**os.environ, **stage.env}, check=True, capture_output=True, text=True
    )
    events = [
        event for line in run.stdout.splitlines() for event in executor.parse_line(state, "stdout", line)
    ]
    assert [event["type"] for event in events] == ["warning", "warning", "warning", "warning", "status"]
    assert events[-1]["data"]["episode_length_s"] == 20.0
    found = await executor.finalize(job_dir, cfg, state, True)
    assert found == {
        "build_id": "build_1",
        "url": "/sim/build_1/",
        "notes": [f"{where}: {text}" for where, text in WARNINGS[:1] + WARNINGS[2:3]],
    }
    sim: SimService = executor.sim
    saved = json.loads((sim.build_dir("build_1") / "robooh.json").read_text(encoding="utf-8"))
    assert saved["name"] == "回放 · 强化学习 · jumper.tripod · 第 150 步"
    scene = saved["scenes"][0]
    assert scene["category"] == "RL 运控" and scene["robot"] == JUMPER["name"]
    assert scene["classification"] == {"lessons": [], "paradigms": ["rl"], "body": JUMPER}
    assert scene["policies"][0]["name"] == "第 150 步"
    assert scene["policies"][0]["source"] == {
        **scene["policies"][0]["source"],
        "kind": "checkpoint",
        "job_id": "job_1",
        "step": 150,
    }
    # What the stage's last line said, kept with the bundle.
    assert scene["policies"][0]["contract"]["episode_length_s"] == 20.0
    assert scene["policies"][0]["contract"]["physics"]["timestep"] == 0.005
    assert not (sim.build_dir("build_1") / "assets").exists()


async def test_a_failed_replay_job_leaves_nothing_to_describe(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    no_uv(monkeypatch)
    executor = make_executor(tmp_path)
    assert await executor.finalize(tmp_path / "jobs" / "build_1", replay_config(), None, False) == {}
    assert await executor.finalize(tmp_path / "jobs" / "build_1", replay_config(), None, True) == {}


async def test_the_replay_job_refuses_what_it_cannot_build(tmp_path: Path) -> None:
    job_dir = tmp_path / "jobs" / "b"
    executor = make_executor(tmp_path, onnx=None)
    with pytest.raises(PlanError, match="ONNX"):
        await executor.plan("b", replay_config(), job_dir)
    executor = make_executor(tmp_path, python=None)
    with pytest.raises(PlanError, match="不存在"):
        await executor.plan("b", replay_config(), job_dir)
    executor = make_executor(tmp_path)
    with pytest.raises(PlanError, match="工具链"):
        await executor.plan("b", replay_config(toolchain="nowhere"), job_dir)
    executor.checkpoints = None  # type: ignore[assignment]
    with pytest.raises(PlanError, match="检查点服务"):
        await executor.plan("b", replay_config(), job_dir)


def test_the_builds_own_lines_report_what_it_did(tmp_path: Path) -> None:
    executor = make_executor(tmp_path)
    state = executor.create_state({})
    line = 'ROBOOH_BUILD_OK {"task": "jumper.tripod", "policy": true}'
    assert list(executor.parse_line(state, "stdout", line)) == [
        {"type": "status", "data": {"detail": "build_ok", "task": "jumper.tripod", "policy": True}}
    ]
    assert state["reported"] == {"task": "jumper.tripod", "policy": True}
    # A mark whose words cannot be read still says what the mark itself says.
    assert list(executor.parse_line(state, "stdout", "ROBOOH_BUILD_OK garbage")) == [
        {"type": "status", "data": {"detail": "build_ok"}}
    ]
    # What the Builder warned is said every time and kept once for the bundle.
    first = json.dumps({"text": "Attach conflict.", "where": "mjz.py:882"})
    again = json.dumps({"text": "Attach conflict.", "where": "sim.py:252"})
    warned = [executor.parse_line(state, "stdout", f"ROBOOH_BUILD_WARNING {said}") for said in (first, again)]
    assert [event["type"] for event in warned[0]] == ["warning"] and warned[0][0]["data"]["reason"] == (
        "mjz.py:882: Attach conflict."
    )
    assert [event["data"]["reason"] for event in warned[1]] == ["sim.py:252: Attach conflict."]
    assert state["notes"] == ["mjz.py:882: Attach conflict."]
    # A build that stops on its own check says why.
    refused = json.dumps({"reason": "没有力矩规律"}, ensure_ascii=False)
    assert list(executor.parse_line(state, "stderr", f"ROBOOH_BUILD_FAILED {refused}")) == [
        {"type": "error", "data": {"detail": "build_failed", "line": "没有力矩规律"}}
    ]
    failed = list(executor.parse_line(None, "stderr", "Traceback (most recent call last):"))
    assert [event["type"] for event in failed] == ["error"]
