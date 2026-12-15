"""Turning a reinforcement-learning task into a scene bundle, with mjswan's Builder.

Only the Builder can take a task's environment config and produce what the browser engine
runs: it calls every observation, command, termination and reset term once, against a
recording stand-in for the mjlab environment, and writes each as a small ONNX graph. So, as
with every toolchain, the backend writes a script and runs it inside the task's own
environment; it never imports mjswan, mjlab or torch itself.

What running it showed (2026-12-14, mjswan 0.14.0 against a checkout of mjrl-lab, the `jumper`
repository):

* mjswan binds a command class by its own class *name*. A class that inherits one it already
  binds — mjrl-lab's `OperatorVelocityCommandCfg` extends mjlab's `UniformVelocityCommandCfg`
  — only has to be registered under its name, which the script does from `COMMAND_BINDINGS`.
  Unbound, the term is skipped with a warning, and the bundle then refuses to load: its
  `command` observation would be fed a zero block.
* An observation term that is not an mjlab function — a wrapper class a task defines, such as
  `jumper.posture`'s `StridedHistory` — cannot be traced this way, and the build stops on it.
  A policy trained on such a task needs its MDP written by hand (design §5.9).
* **A policy has to say which joints its actions drive** (`policy_joint_names`), or nothing of
  the task's actuators reaches the browser. The torque law of an actuator mjlab computes in
  Python — jumper's is a servo: PD clipped to a measured torque-speed curve — is traced only
  for a policy whose joints are known; the Builder infers them from the export's metadata or
  the task's action terms, and for jumper neither answers (22 joints named in one, 20 in the
  other). It warns, and builds a bundle that loads and runs — with the model's bare actuators:
  the joint targets are written straight out as torques, and the robot is left pinned at its
  joint stops. Seen in the page as a robot standing perfectly still under any command. So the
  script works the names out and passes them, and checks afterwards that every joint-position
  action has a law behind it (`undriven`).
* A task's `play` config sets `episode_length_s` to a thousand million: a replay never ends
  while somebody is watching. The Lab's episodes end as the training ones did.
* A task's `encoder_bias` event — every joint's encoder reading off by up to 0.015 rad, drawn
  once at startup and kept — is left by the Builder to the policy's own config (`encoder_bias`),
  which a bundle has no startup to draw at. Unpassed, the replay runs with no bias at all, and
  nothing in the document says so. The script draws one bias per driven joint, from the policy's
  own bytes, and passes it.
* The scene the bundle ends with carries the task's own physics — jumper's: a 0.005 s step,
  `implicitfast`, 10 solver iterations — and the browser engine takes `control_dt / timestep`
  substeps of it a control step, four here, as the task's `decimation` says. The Builder warns
  of attach conflicts on the way (the robot's file says 0.001 s; the parent, still unconfigured,
  keeps 0.002): what the last scene says is what counts. The script reads it back and refuses a
  bundle that steps differently from the task's simulation config (`differs`).
* The Builder writes its own demo viewer beside the bundle (about 21 MB of engine files this
  site already ships); `finish_bundle` drops it.
"""

from __future__ import annotations

import json
import shutil
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from pydantic import BaseModel, Field

from ..process import run_capture
from ..store import atomic_write_text
from .builder import MJSWAN_VERSION, hold_document, read_manifest
from .models import PolicyMeta, RoboSimBuild, SceneMeta

#: One build traces each term once; the robot's meshes are what take the time (22 MB of them
#: took 3 s), and the first run in an environment also compiles a few kernels.
BUILD_TIMEOUT_S = 900.0

#: The Builder ends by opening its own app in a browser unless told not to.
BUILD_ENV = {"MJSWAN_NO_LAUNCH": "1", "PYTHONUNBUFFERED": "1"}

#: What the Builder writes for its demo viewer. This bundle needs none of it: the page embeds
#: the engine, once, for every scene.
VIEWER_FILES = ("assets", "index.html", "logo.svg", "robots.txt")

#: Command classes a task family defines that inherit, whole, one mjswan already binds: by
#: their own names, to the binding of the class they extend.
COMMAND_BINDINGS = {"OperatorVelocityCommandCfg": "UniformVelocityCommandCfg"}

#: The robots whose tasks the Lab builds, by the family a task id starts with. A family that is
#: not here is named by its id.
BODY_NAMES = {"jumper": "跳跳（Jumper）"}

SCRIPT_NAME = "task_build.py"
SPEC_NAME = "task_build.json"

#: What the script says on its own account, one JSON object to a line: that it finished, what
#: it could not do, and what the Builder warned while building.
OK_MARK = "RoboSim_BUILD_OK "
FAILED_MARK = "RoboSim_BUILD_FAILED "
WARNING_MARK = "RoboSim_BUILD_WARNING "
MARKS = (OK_MARK, FAILED_MARK, WARNING_MARK)

#: The line of the script past which the task's environment is needed. Everything above it is
#: the standard library's alone (and MuJoCo, by lazily importing it), which is what lets
#: test_task_build.py run the script's checks against a model of its own.
NEEDS_ENVIRONMENT = "# ---- from here on, the task's environment is needed ----"

# Runs inside the task's environment, with the spec's path as its only argument.
_SCRIPT = r'''
"""Written by RoboSim.sim.task_build; runs inside the task's own environment."""
import json
import math
import re
import sys
import tempfile
import warnings
import zipfile
from pathlib import Path

spec = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))

#: The action kinds whose output is a joint target that some law has to turn into torque.
POSITION_KINDS = ("joint_position", "joint_position_relative")


def say(mark, **what):
    print(mark + json.dumps(what, ensure_ascii=False), flush=True)


def fail(reason):
    say("RoboSim_BUILD_FAILED ", reason=reason)
    raise SystemExit(1)


def short(name):
    return name.rpartition("/")[2]


def action_terms(env_cfg):
    return getattr(getattr(env_cfg, "actions", None), "terms", None) or env_cfg.actions or {}


def driven_joints(env_cfg, joint_names):
    """The joints the task's joint actions drive, as the scene's model names them — with the
    entity's prefix, where the model carries one — in the order a policy's actions come out in:
    each term's `actuator_names` over the entity's joints, in joint order unless the term keeps
    its own (as mjlab's `find_joints_by_actuator_names` does). The Builder names the traced
    actuator laws' joints the way these are named, and the engine looks those up as they are."""
    names = []
    for term in action_terms(env_cfg).values():
        entity = getattr(term, "entity_name", None)
        patterns = [re.compile(p) for p in (getattr(term, "actuator_names", None) or [])]
        if getattr(term, "preserve_order", False):
            mine = [joint for p in patterns for joint in joint_names if p.fullmatch(joint)]
        else:
            mine = [joint for joint in joint_names if any(p.fullmatch(joint) for p in patterns)]
        names += [joint if "/" in joint or not entity else f"{entity}/{joint}" for joint in mine]
    return list(dict.fromkeys(names))


def scenes_in(document, output):
    """Each built scene with the MuJoCo model compiled from its bundle: what the browser will
    run, read back."""
    import mujoco

    for project in document["projects"]:
        for scene in project["scenes"]:
            bundle = Path(output) / project["id"] / scene["id"] / "scene.mjz"
            if not bundle.is_file():
                continue
            with tempfile.TemporaryDirectory() as unpacked:
                with zipfile.ZipFile(bundle) as archive:
                    archive.extractall(unpacked)
                (entry,) = [path for path in Path(unpacked).iterdir() if path.suffix == ".xml"]
                yield scene, mujoco.MjModel.from_xml_path(str(entry))


def undriven(scene, mj):
    """Joint-position actions with joints that nothing would drive as the task did: the term
    has no PD of its own, no traced actuator law names them, and MuJoCo's actuator on them
    has no bias term — it turns whatever is written to it straight into force."""
    import mujoco

    bare = []
    for actuator in range(mj.nu):
        if mj.actuator_trntype[actuator] != mujoco.mjtTrn.mjTRN_JOINT:
            continue
        if mj.actuator_biastype[actuator] == mujoco.mjtBias.mjBIAS_NONE:
            bare.append(mj.joint(int(mj.actuator_trnid[actuator, 0])).name)
    found = []
    for mdp in scene["mdps"]:
        laws = {short(joint) for law in (mdp.get("actuators") or {}).values() for joint in law["joints"]}
        for name, term in (mdp.get("actions") or {}).items():
            if term.get("type") not in POSITION_KINDS or term.get("stiffness") is not None:
                continue
            patterns = [re.compile(p) for p in term.get("actuator_names") or (".*",)]
            loose = [
                joint
                for joint in bare
                if short(joint) not in laws and any(p.fullmatch(joint) for p in patterns)
            ]
            if loose:
                found.append(f"{name}（{', '.join(short(j) for j in loose)}）")
    return found


def physics_of(mj, control_dt):
    """How a built scene steps: the physics step, how many of them a control step takes, and
    the integrator and solver that move it."""
    import mujoco

    def named(enumeration, value):
        """`mjINT_IMPLICITFAST` → `implicitfast`: the way a task's config spells it."""
        return enumeration(value).name.partition("_")[2].lower()

    timestep = float(mj.opt.timestep)
    return {
        "timestep": timestep,
        "substeps": max(1, round(control_dt / timestep)) if control_dt and timestep else None,
        "integrator": named(mujoco.mjtIntegrator, mj.opt.integrator),
        "solver": named(mujoco.mjtSolver, mj.opt.solver),
        "iterations": int(mj.opt.iterations),
    }


def differs(built, mujoco_cfg, decimation):
    """Where how a built scene steps differs from the task's simulation config — its
    `sim.mujoco` and its `decimation` — as `{"timestep": (0.002, 0.005), …}`. Empty where they
    agree, or where the task says nothing about a field, or leaves it to MuJoCo ("auto")."""
    differ = {}
    for field in ("timestep", "integrator", "solver", "iterations"):
        wanted = getattr(mujoco_cfg, field, None)
        if wanted is None or wanted == "auto":
            continue
        got = built[field]
        if isinstance(wanted, str):
            same = got == wanted.lower()
        else:
            same = math.isclose(got, wanted)
        if not same:
            differ[field] = (got, wanted)
    if isinstance(decimation, int) and built["substeps"] != decimation:
        differ["substeps"] = (built["substeps"], decimation)
    return differ


def encoder_bias(env_cfg, joints, seed):
    """One encoder bias per driven joint, drawn as the task's `encoder_bias` event draws one at
    startup and then keeps. The Builder leaves that event to the policy's own config, and a
    bundle has no startup to draw at: the draw is made here, once, from the policy's own bytes,
    and written into the bundle. None where the task biases no encoder."""
    import hashlib
    import random

    term = (getattr(env_cfg, "events", None) or {}).get("encoder_bias")
    low, high = (getattr(term, "params", None) or {}).get("bias_range") or (None, None)
    if low is None or high is None:
        return None
    rng = random.Random(int(hashlib.sha256(seed).hexdigest(), 16))
    span = [float(low), float(high)]
    return {"range": span, "values": [rng.uniform(*span) for _ in joints]}


# ---- from here on, the task's environment is needed ----
# Both go last: the environment keeps its own numpy, mujoco and torch, and takes from these
# only what it lacks.
if spec["overlay"]:
    sys.path.append(spec["overlay"])
if spec["repo"]:
    sys.path.append(spec["repo"])

import onnx

import mjswan
from mjswan.managers.command_manager import _custom_registry, register_command

for own, parent in spec["bindings"].items():
    register_command(own, _custom_registry[parent])

if spec["repo"]:
    from tasks.registry import load_env_cfg
else:
    from mjlab.tasks.registry import load_env_cfg


# `play`: the task's replay config — no observation noise — which is what a person driving a
# trained policy should see. Its episodes are set never to end; the Lab's end as the policy's
# training episodes did, so that each one starts from a fresh reset.
env_cfg = load_env_cfg(spec["task"], play=True)
env_cfg.episode_length_s = load_env_cfg(spec["task"], play=False).episode_length_s
model = onnx.load(spec["policy"]) if spec["policy"] else None
driven, pose, bias = [], [], None
if model is not None:
    # What drives the joints is traced only for a policy whose joints are known (above).
    meta = {prop.key: prop.value for prop in model.metadata_props}
    joint_names = [name for name in meta.get("joint_names", "").split(",") if name]
    if not joint_names:
        fail("导出的策略文件没有带着关节名（元数据里没有 joint_names），无从知道它的动作对应哪些关节")
    rest = [float(value) for value in meta.get("default_joint_pos", "").split(",") if value.strip()]
    if len(rest) != len(joint_names):
        fail("导出的策略文件里的默认关节位置和关节名对不上，动作项的偏置无从取")
    driven = driven_joints(env_cfg, joint_names)
    # The pose an action with `use_default_offset` adds its output to, the driven joints' own.
    pose = dict(zip(joint_names, rest, strict=True))
    pose = [pose[short(joint)] for joint in driven]
    width = model.graph.output[0].type.tensor_type.shape.dim[1].dim_value
    if len(driven) != width:
        fail(
            f"策略输出 {width} 维，任务的动作项却点名 {len(driven)} 个关节："
            + ", ".join(driven or joint_names)
        )
    bias = encoder_bias(env_cfg, driven, Path(spec["policy"]).read_bytes())

# What the Builder and the task want said is said, whatever the stage of the build it comes from.
with warnings.catch_warnings(record=True) as caught:
    warnings.simplefilter("always")
    builder = mjswan.Builder(base_path=spec["base_path"])
    scene = builder.add_project(name=spec["project"]).add_scene_mjlab(spec["task"], env_cfg=env_cfg)
    if model is not None:
        scene.add_policy(
            name="trained",
            policy=model,
            # What the run wrote beside its weights: joint names and rest pose among them.
            metadata=meta,
            policy_joint_names=driven,
            default_joint_pos=pose,
            encoder_bias=bias["values"] if bias else None,
            commands=env_cfg.commands,
            actions=env_cfg.actions,
            terminations=env_cfg.terminations,
            default=True,
        )
    builder.build(output_dir=spec["output"])

# Torch's exporter has its own opinions on every export, the same ones each time; they are
# not for the learner.
for warning in caught:
    origin = Path(warning.filename)
    if not issubclass(warning.category, (UserWarning, RuntimeWarning)):
        continue
    if any(part in ("torch", "onnx", "onnxscript") for part in origin.parts):
        continue
    say("RoboSim_BUILD_WARNING ", text=str(warning.message), where=f"{origin.name}:{warning.lineno}")

manifest = Path(spec["output"]) / "manifest.json"
if not manifest.is_file():
    fail("Builder 没有写出 manifest.json")
document = json.loads(manifest.read_text(encoding="utf-8"))
mdps = [mdp for project in document["projects"] for scene_ in project["scenes"] for mdp in scene_["mdps"]]
laws = {name: law.get("doc") for mdp in mdps for name, law in (mdp.get("actuators") or {}).items()}
# What was built, read back from the bundles: how they step, and whether anything drives the robot.
stepped, loose = None, []
sim_cfg = getattr(env_cfg, "sim", None)
for built_scene, mj in scenes_in(document, spec["output"]):
    stepped = physics_of(mj, built_scene.get("control_dt"))
    differ = differs(
        stepped, getattr(sim_cfg, "mujoco", None), getattr(env_cfg, "decimation", None)
    )
    if differ:
        fail(
            "构建出来的场景按另一套物理设置推进，和训练时不一样："
            + "；".join(f"{field} 是 {got}，任务配置是 {wanted}" for field, (got, wanted) in differ.items())
        )
    if model is not None:
        loose += undriven(built_scene, mj)
if loose:
    fail(
        "构建出来的场景包里，这些动作项背后没有力矩规律，浏览器不会按训练时的方式驱动机器人："
        + "；".join(loose)
    )
say(
    "RoboSim_BUILD_OK ",
    task=spec["task"],
    policy=bool(spec["policy"]),
    episode_length_s=env_cfg.episode_length_s,
    physics=stepped,
    encoder_bias=bias,
    policy_joint_names=driven,
    default_joint_pos=pose,
    actuator_laws=laws,
)
'''


@dataclass(frozen=True)
class TaskBuild:
    """One task to build, and where its definition and its policy live."""

    task: str
    #: A checkout whose `tasks.registry` knows the task (an mjrl-lab repository); None for a
    #: task mjlab's own registry knows.
    repo: Path | None = None
    #: An exported policy to attach. None gives the scene alone, with nothing driving it.
    policy: Path | None = None
    project: str = "RoboSim"
    base_path: str = "/"

    def spec(self, *, output: Path, overlay: Path | None) -> dict[str, Any]:
        """What the script is told. Every path is absolute: the script runs from the task's
        directory, not the backend's, so a relative one would point somewhere else there."""
        return {
            "task": self.task,
            "repo": _absolute(self.repo),
            "policy": _absolute(self.policy),
            "project": self.project,
            "base_path": self.base_path,
            "bindings": dict(COMMAND_BINDINGS),
            "output": _absolute(output),
            "overlay": _absolute(overlay),
        }


def _absolute(path: Path | None) -> str | None:
    return str(path.expanduser().resolve()) if path else None


class TaskImport(BaseModel):
    """A bundle to build from a task: what to build, and what the Lab says about the scene."""

    build_id: str = Field(min_length=1, max_length=64)
    name: str = Field(min_length=1)
    description: str = ""
    task: str = Field(min_length=1)
    repo: Path | None = None
    policy: Path | None = None
    #: What to call the policy in the page, and a line on where it came from.
    policy_name: str = "trained"
    policy_summary: str = ""
    #: Kept beside the policy's provenance: the run, the step, what trained it.
    policy_source: dict[str, Any] = Field(default_factory=dict)
    project: str = "RoboSim"
    #: The interpreter of the environment the task lives in. Only a bundle someone else built
    #: may leave it out.
    python: str | None = Field(default=None, min_length=1)
    #: The scene as the Lab describes it. Its id, project, policies and control rate are the
    #: build's to say; so is its name, unless one is given here.
    scene: SceneMeta


def write_stage(work_dir: Path, spec: Mapping[str, Any]) -> list[str]:
    """Write the script and its spec into `work_dir`; the arguments that run it."""
    work_dir.mkdir(parents=True, exist_ok=True)
    atomic_write_text(work_dir / SCRIPT_NAME, _SCRIPT)
    atomic_write_text(work_dir / SPEC_NAME, json.dumps(spec, ensure_ascii=False, indent=1))
    return [str(work_dir / SCRIPT_NAME), str(work_dir / SPEC_NAME)]


def stage_argv(python: str, work_dir: Path, spec: Mapping[str, Any]) -> list[str]:
    return [python, *write_stage(work_dir, spec)]


def tail_of(output: str, limit: int = 1500) -> str:
    """The end of a failed build's output: where its error is."""
    text = output.strip()
    return text[-limit:] if len(text) > limit else text


def said_in(line: str) -> tuple[str, dict[str, Any]] | None:
    """The mark a line was said under, and what followed it; None for any other line. A mark
    whose words cannot be read still says what the mark itself says."""
    for mark in MARKS:
        if mark not in line:
            continue
        try:
            said = json.loads(line.partition(mark)[2])
        except json.JSONDecodeError:
            said = None
        return (mark, said) if isinstance(said, dict) else (mark, {})
    return None


def _said(result: Any, mark: str) -> list[dict[str, Any]]:
    """What the script said under `mark` in a run, as it said it."""
    found: list[dict[str, Any]] = []
    for stream in (result.stdout or "", result.stderr or ""):
        for line in stream.splitlines():
            said = said_in(line)
            if said and said[0] == mark:
                found.append(said[1])
    return found


def failure_of(result: Any) -> str:
    """Why a build did not finish, in the script's words where it said so, else the end of its
    output, else why it could not run."""
    if result.timed_out:
        return "超时"
    for said in _said(result, FAILED_MARK):
        if said.get("reason"):
            return str(said["reason"])
    return result.error or tail_of(result.stderr or result.stdout)


def warnings_of(result: Any) -> list[str]:
    """What the Builder and the task warned while building, each as `where: text`. The same
    warning from several places — one scene is attached more than once — is said once."""
    said: dict[str, str] = {}
    for warning in _said(result, WARNING_MARK):
        text = str(warning.get("text", ""))
        if text:
            said.setdefault(text, f"{warning.get('where', '?')}: {text}")
    return list(said.values())


def reported_of(result: Any) -> dict[str, Any]:
    """What the script reported on finishing: the episode length, how the scene steps, the
    encoder bias it drew, the joints the policy drives, the actuator laws traced."""
    said = _said(result, OK_MARK)
    return said[-1] if said else {}


def finish_bundle(out_dir: Path) -> dict[str, Any]:
    """Drop the demo viewer and have every termination hold its episode; the document, empty
    when the Builder wrote none."""
    for name in VIEWER_FILES:
        path = out_dir / name
        if path.is_dir():
            shutil.rmtree(path)
        else:
            path.unlink(missing_ok=True)
    path = out_dir / "manifest.json"
    if read_manifest(path) is None:
        return {}
    hold_document(path)
    return read_manifest(path) or {}


def _pick(source: dict[str, Any], keys: tuple[str, ...]) -> dict[str, Any]:
    return {key: source[key] for key in keys if source.get(key) is not None}


def policy_contract(
    mdp: dict[str, Any], control_dt: float | None, reported: Mapping[str, Any] | None = None
) -> dict[str, Any]:
    """What the built MDP says the policy is given, does and is ended by, for the benches to
    show.

    An observation term's `size` in the document is one frame's; `history_length` frames of it
    are stacked, so what the network sees of a term is `size × max(history_length, 1)`.

    How long an episode runs and how the scene steps are not in the document: the build says
    them (`reported`), from the task's config and from the bundle it read back. So is the
    encoder bias the bundle fixed for the policy's joints.
    """
    reported = reported or {}
    bias = reported.get("encoder_bias") if isinstance(reported.get("encoder_bias"), dict) else None
    observations = [
        _pick(term, ("name", "size", "history_length", "func", "doc", "params"))
        for term in (mdp.get("observations") or {}).get("actor", [])
    ]
    actions: dict[str, Any] = {}
    for name, term in (mdp.get("actions") or {}).items():
        scale = term.get("scale")
        actions[name] = {
            **_pick(term, ("type", "use_default_offset", "doc", "stiffness", "damping")),
            "actuators": len(term.get("actuator_names") or []),
            "scale": sorted({round(float(value), 6) for value in scale.values()})
            if isinstance(scale, dict)
            else scale,
        }
    fused = (mdp.get("terminations") or {}).get("__fused__") or {}
    terminations = (
        [_pick(lane, ("name", "func", "doc", "params")) for lane in fused.get("lanes", [])]
        if fused
        else [{"name": name} for name in mdp.get("terminations") or {}]
    )
    return {
        "obs_dim": sum(
            int(term.get("size") or 0) * max(int(term.get("history_length") or 1), 1) for term in observations
        ),
        "act_dim": sum(action["actuators"] for action in actions.values()),
        "control_hz": round(1 / control_dt) if control_dt else None,
        "observations": observations,
        "actions": actions,
        "commands": {
            name: _pick(term, ("command_field", "resampling_time_range", "rand_ranges", "doc"))
            for name, term in (mdp.get("commands") or {}).items()
        },
        "events": [
            _pick(term, ("name", "mode", "func", "doc", "params", "rand_ranges"))
            for term in mdp.get("events") or []
        ],
        "terminations": terminations,
        #: The torque laws traced from the task's own actuators, which the browser runs in
        #: place of a term's PD.
        "actuators": {
            name: {**_pick(law, ("func", "doc")), "joints": len(law.get("joints") or [])}
            for name, law in (mdp.get("actuators") or {}).items()
        },
        #: As the training episodes ran: a replay ends when they did, and steps as they stepped.
        "episode_length_s": reported.get("episode_length_s"),
        "physics": reported.get("physics"),
        #: Drawn once at the build, where the task has the event, and written into the bundle.
        "encoder_bias": (
            {"range": bias["range"], "joints": len(bias.get("values") or [])}
            if bias and bias.get("range")
            else None
        ),
    }


def scene_metadata(
    entry: dict[str, Any],
    mdps: list[dict[str, Any]],
    template: SceneMeta,
    source: dict[str, Any],
    fallback_name: str = "",
    reported: Mapping[str, Any] | None = None,
) -> SceneMeta:
    """The Lab's account of one built scene: the document's ids, policies and rate, over what
    `template` says the scene is for, with what the build reported (`reported`). A scene with
    no name of its own takes `fallback_name`, and failing that what the build calls it."""
    by_id = {mdp.get("id"): mdp for mdp in mdps}
    policies: list[dict[str, Any]] = []
    for policy in entry["policies"]:
        mdp = by_id.get(policy.get("mdp"))
        policies.append(
            PolicyMeta(
                id=policy["id"],
                name=policy["name"],
                role="policy",
                contract=policy_contract(mdp, entry.get("control_dt"), reported) if mdp else {},
                source=dict(source),
            ).model_dump()
        )
    data = template.model_dump()
    data.update(
        id=entry["scene_id"],
        project_id=entry["project_id"],
        name=template.name or fallback_name or entry["name"],
        # A scene built from a task comes from that task: what was built from what, and what
        # was said while building.
        source=dict(source),
        policies=policies,
        default_policy=next((p["id"] for p in entry["policies"] if p["default"]), None),
        control_hz=round(1 / entry["control_dt"]) if entry.get("control_dt") else None,
        evaluable=template.evaluable or bool(policies),
    )
    return SceneMeta.model_validate(data)


async def ensure_overlay(directory: Path, python: str) -> Path | None:
    """Where the build script finds mjswan, installed there first if it is not there yet.

    It goes into a directory of the Lab's own, which the script appends to its path: the task's
    environment is never changed. It is installed without its dependencies on purpose — the
    environment already has the mujoco and onnx it pins, and a second numpy ahead of torch's
    is the kind of breakage that surfaces as a crash deep inside warp.

    None when uv is missing or cannot reach the index: the environment's own mjswan is used
    then, if it has one, and the build says so if it has not.
    """
    if (directory / f"mjswan-{MJSWAN_VERSION}.dist-info").is_dir():
        return directory
    uv = shutil.which("uv")
    if uv is None:
        return None
    staging = directory.with_name(directory.name + ".tmp")
    shutil.rmtree(staging, ignore_errors=True)
    result = await run_capture(
        [
            uv,
            "pip",
            "install",
            "--quiet",
            "--target",
            str(staging),
            "--python",
            python,
            "--no-deps",
            f"mjswan=={MJSWAN_VERSION}",
        ],
        timeout=600,
    )
    if result.returncode != 0 or not (staging / "mjswan").is_dir():
        shutil.rmtree(staging, ignore_errors=True)
        return None
    shutil.rmtree(directory, ignore_errors=True)
    staging.replace(directory)
    return directory


def task_body(task: str, name: str | None = None) -> dict[str, str]:
    """The body a task is about, for the page's tree: `{"id": "jumper", "name": "跳跳（Jumper）"}`."""
    family = task.split(".", 1)[0]
    return {"id": family, "name": name or BODY_NAMES.get(family, family)}


def bundle_metadata(
    document: dict[str, Any],
    request: TaskImport,
    notes: Sequence[str] = (),
    reported: Mapping[str, Any] | None = None,
) -> RoboSimBuild:
    """`RoboSim.json` for a bundle the Builder wrote, from `request` and the document. `notes`
    are what the Builder and the task said while building and `reported` what the build said
    of itself at the end; both are kept with the bundle for the page."""
    now = datetime.now(UTC).isoformat(timespec="seconds")
    source = {
        "kind": "task",
        "task": request.task,
        "repo": request.repo.name if request.repo else None,
        "policy": request.policy.name if request.policy else None,
        "built_at": now,
        **({"notes": list(notes)} if notes else {}),
    }
    built = [
        (project, scene) for project in document.get("projects", []) for scene in project.get("scenes", [])
    ]
    scenes: list[SceneMeta] = []
    for project, scene in built:
        entry = {
            "scene_id": scene.get("id"),
            "project_id": project.get("id"),
            "name": scene.get("name") or scene.get("id"),
            "control_dt": scene.get("control_dt"),
            "policies": [
                {
                    "id": p.get("id"),
                    "name": request.policy_name if p.get("id") == "trained" else p.get("name"),
                    "default": bool(p.get("default")),
                    "mdp": p.get("mdp"),
                }
                for p in scene.get("policies", [])
            ],
        }
        # A bundle of one scene is that scene, by the bundle's own name.
        scenes.append(
            scene_metadata(
                entry,
                scene.get("mdps") or [],
                request.scene.model_copy(deep=True),
                source,
                request.name if len(built) == 1 else "",
                reported,
            )
        )
        for policy in scenes[-1].policies:
            policy.source = {**source, **request.policy_source}
            policy.summary = request.policy_summary
    return RoboSimBuild(
        id=request.build_id,
        name=request.name,
        kind="mjswan",
        description=request.description,
        source=source,
        scenes=scenes,
    )


__all__ = [
    "BUILD_ENV",
    "BUILD_TIMEOUT_S",
    "COMMAND_BINDINGS",
    "MARKS",
    "NEEDS_ENVIRONMENT",
    "SCRIPT_NAME",
    "SPEC_NAME",
    "TaskBuild",
    "TaskImport",
    "bundle_metadata",
    "ensure_overlay",
    "failure_of",
    "finish_bundle",
    "policy_contract",
    "reported_of",
    "said_in",
    "scene_metadata",
    "stage_argv",
    "tail_of",
    "task_body",
    "warnings_of",
    "write_stage",
]
