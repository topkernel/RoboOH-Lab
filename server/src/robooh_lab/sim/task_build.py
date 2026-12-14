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
* The Builder writes its own demo viewer beside the bundle (about 21 MB of engine files this
  site already ships); `finish_bundle` drops it.
"""

from __future__ import annotations

import json
import shutil
from collections.abc import Mapping
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from pydantic import BaseModel, Field

from ..process import run_capture
from ..store import atomic_write_text
from .builder import MJSWAN_VERSION, hold_document, read_manifest
from .models import PolicyMeta, RoboohBuild, SceneMeta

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

# Runs inside the task's environment, with the spec's path as its only argument.
_SCRIPT = r'''
"""Written by robooh_lab.sim.task_build; runs inside the task's own environment."""
import json
import sys
from pathlib import Path

spec = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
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

# `play`: the task's replay config — no observation noise, episodes that do not end while
# somebody is watching — which is what a person driving a trained policy should see.
env_cfg = load_env_cfg(spec["task"], play=True)
builder = mjswan.Builder(base_path=spec["base_path"])
scene = builder.add_project(name=spec["project"]).add_scene_mjlab(spec["task"], env_cfg=env_cfg)
if spec["policy"]:
    scene.add_policy(
        name="trained",
        policy=onnx.load(spec["policy"]),
        commands=env_cfg.commands,
        actions=env_cfg.actions,
        terminations=env_cfg.terminations,
        default=True,
    )
builder.build(output_dir=spec["output"])
print("ROBOOH_BUILD_OK " + json.dumps({"task": spec["task"], "policy": bool(spec["policy"])}))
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
    project: str = "RoboOH-Lab"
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
    project: str = "RoboOH-Lab"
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


def policy_contract(mdp: dict[str, Any], control_dt: float | None) -> dict[str, Any]:
    """What the built MDP says the policy is given, does and is ended by, for the benches to
    show.

    An observation term's `size` in the document is one frame's; `history_length` frames of it
    are stacked, so what the network sees of a term is `size × max(history_length, 1)`.
    """
    observations = [
        _pick(term, ("name", "size", "history_length", "func", "doc", "params"))
        for term in (mdp.get("observations") or {}).get("actor", [])
    ]
    actions: dict[str, Any] = {}
    for name, term in (mdp.get("actions") or {}).items():
        scale = term.get("scale")
        actions[name] = {
            **_pick(term, ("type", "use_default_offset", "doc")),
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
    }


def scene_metadata(
    entry: dict[str, Any],
    mdps: list[dict[str, Any]],
    template: SceneMeta,
    source: dict[str, Any],
    fallback_name: str = "",
) -> SceneMeta:
    """The Lab's account of one built scene: the document's ids, policies and rate, over what
    `template` says the scene is for. A scene with no name of its own takes `fallback_name`,
    and failing that what the build calls it."""
    by_id = {mdp.get("id"): mdp for mdp in mdps}
    policies: list[dict[str, Any]] = []
    for policy in entry["policies"]:
        mdp = by_id.get(policy.get("mdp"))
        policies.append(
            PolicyMeta(
                id=policy["id"],
                name=policy["name"],
                role="policy",
                contract=policy_contract(mdp, entry.get("control_dt")) if mdp else {},
                source=dict(source),
            ).model_dump()
        )
    data = template.model_dump()
    data.update(
        id=entry["scene_id"],
        project_id=entry["project_id"],
        name=template.name or fallback_name or entry["name"],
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


def bundle_metadata(document: dict[str, Any], request: TaskImport) -> RoboohBuild:
    """`robooh.json` for a bundle the Builder wrote, from `request` and the document."""
    now = datetime.now(UTC).isoformat(timespec="seconds")
    source = {
        "kind": "task",
        "task": request.task,
        "repo": request.repo.name if request.repo else None,
        "policy": request.policy.name if request.policy else None,
        "built_at": now,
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
            )
        )
        for policy in scenes[-1].policies:
            policy.source = {**source, **request.policy_source}
            policy.summary = request.policy_summary
    return RoboohBuild(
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
    "SCRIPT_NAME",
    "SPEC_NAME",
    "TaskBuild",
    "TaskImport",
    "bundle_metadata",
    "ensure_overlay",
    "finish_bundle",
    "policy_contract",
    "scene_metadata",
    "stage_argv",
    "tail_of",
    "task_body",
    "write_stage",
]
