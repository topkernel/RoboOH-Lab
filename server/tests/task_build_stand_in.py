"""A stand-in for the task's environment, used by test_task_build.py.

It is invoked the way the backend invokes the build — `<python> task_build.py task_build.json` —
and answers the way mjswan's Builder does: a bundle in the spec's output directory, with its
demo viewer beside it, and a marker line on stdout. With `STAND_IN_FAIL` set it fails the way
a build fails on a term it cannot trace; with `STAND_IN_WARN` it warns first, as the Builder
does on a real build; with `STAND_IN_REFUSE` it stops on its own check of what it built.

The traced MDP it writes, the warnings and the report are what a real build of `jumper.tripod`
produced (2026-12-14; sizes are one frame's — the four 20-wide terms carry five frames each,
which is the network's 411).
"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path

LEGS = ("LF", "RF", "LM", "RM", "LR", "RR")
#: The robot's 22 joints as the built scene names them; the policy drives all but the grippers.
ALL_JOINTS = [f"robot/{leg}_J{k}_joint" for leg in LEGS for k in range(5 if leg in ("LF", "RF") else 3)]
DRIVEN = [joint for joint in ALL_JOINTS if "_J4_" not in joint]
SERVO = "PD torque clipped to the servo's measured torque-speed curve."

MDP = {
    "id": "trained",
    "commands": {
        "twist": {
            "name": "OnnxCommand",
            "command_field": "vel_command_b",
            "resampling_time_range": [3.0, 8.0],
            "rand_ranges": [[-0.5, 0.5], [-0.5, 0.5], [-0.75, 0.75]],
        }
    },
    "actions": {
        "joint_pos": {
            "type": "joint_position",
            "scale": {joint: 0.25 for joint in DRIVEN},
            "actuator_names": DRIVEN,
            "use_default_offset": True,
        }
    },
    "observations": {
        "actor": [
            {"name": "base_ang_vel", "size": 3, "func": "mjlab.envs.mdp.observations:builtin_sensor"},
            {"name": "projected_gravity", "size": 3},
            {"name": "joint_pos", "size": 20, "history_length": 5},
            {"name": "joint_vel", "size": 20, "history_length": 5},
            {"name": "actions", "size": 20, "history_length": 5},
            {"name": "command", "size": 3},
            {"name": "actuator_force", "size": 20, "history_length": 5},
            {"name": "gait_phase", "size": 2, "func": "tasks.jumper.tripod.mdp.phase:phase_clock"},
        ]
    },
    "terminations": {
        "__fused__": {
            "fused": "mdp/trained/term/terminations.onnx",
            "lanes": [
                {"name": "time_out", "time_out": True},
                {"name": "fell_over", "params": {"limit_angle": 0.8726646259971648}},
            ],
        }
    },
    "actuators": {
        "ServoCurveActuator_0": {
            "joints": ALL_JOINTS,
            "onnx": "mdp/trained/actuator/ServoCurveActuator_0.onnx",
            "func": "tasks.jumper.common.actuator:ServoCurveActuator",
            "doc": SERVO,
        }
    },
    "events": [
        {"name": "reset_base", "mode": "reset", "params": {"pose_range": {}}, "rand_ranges": [[-0.5, 0.5]]},
        {"name": "foot_friction", "mode": "startup", "doc": "Randomize geom friction."},
        {
            "name": "encoder_bias",
            "mode": "startup",
            "func": "mjlab.envs.mdp.dr.joint:encoder_bias",
            "doc": "Randomize encoder bias to simulate joint encoder calibration errors.",
            # As the Builder leaves it: not traced, for the policy's own config to say.
            "params": {"asset_cfg": {"entity": "robot"}, "bias_range": [-0.015, 0.015]},
        },
    ],
}

#: What the build says of itself at the end.
REPORT = {
    "episode_length_s": 20.0,
    "physics": {
        "timestep": 0.005,
        "substeps": 4,
        "integrator": "implicitfast",
        "solver": "newton",
        "iterations": 10,
    },
    "encoder_bias": {"range": [-0.015, 0.015], "values": [0.0041] * 20},
    "policy_joint_names": DRIVEN,
    # fmt: off
    "default_joint_pos": [
        -0.551,
        -1.066,
        -0.441,
        -1.374,
        0.552,
        -1.066,
        0.441,
        1.417,
        0.001,
        0.536,
        -1.827,
        -0.001,
        -0.538,
        1.831,
        0.631,
        0.553,
        -1.865,
        -0.633,
        -0.555,
        1.868,
    ],
    # fmt: on
    "actuator_laws": {"ServoCurveActuator_0": SERVO},
}

ATTACH_CONFLICT = (
    "Attach conflict when attaching 'jumper' to 'mjlab scene', policy is 'warning'\n"
    "timestep: parent has 0.002 (default), child has 0.001, keeping parent value\n"
    "integrator: parent has 0 (default), child has 3, keeping parent value"
)
#: `(where, text)`, in the order a real build warned them: the same conflict from three places.
WARNINGS = [
    ("mjz.py:882", ATTACH_CONFLICT),
    ("mjz.py:578", ATTACH_CONFLICT),
    (
        "scene.py:66",
        "Entity 'robot' has non-default <option> fields (integrator, timestep) that will not be "
        "propagated by MjSpec.attach(). Use MujocoCfg instead.",
    ),
    ("sim.py:252", ATTACH_CONFLICT),
]
REFUSAL = (
    "构建出来的场景包里，这些动作项背后没有力矩规律，浏览器不会按训练时的方式驱动机器人："
    "joint_pos（LF_J0_joint, LF_J1_joint）"
)


def write_bundle(output: Path, task: str, project: str, policy: bool) -> None:
    """What the Builder leaves in `output`: the bundle, and its demo viewer beside it."""
    project_id = project.lower()
    scene_id = task.replace(".", "_")
    scene_dir = output / project_id / scene_id
    scene_dir.mkdir(parents=True)
    (scene_dir / "scene.mjz").write_bytes(b"PK")
    policies: list[dict] = []
    if policy:
        (scene_dir / "policy").mkdir()
        (scene_dir / "policy" / "trained.onnx").write_bytes(b"onnx")
        policies = [
            {
                "id": "trained",
                "name": "trained",
                "default": True,
                "mdp": "trained",
                "onnx": "policy/trained.onnx",
            }
        ]
    document = {
        "format": 11,
        "version": "0.14.0",
        "projects": [
            {
                "id": project_id,
                "name": project,
                "scenes": [
                    {"id": scene_id, "name": task, "control_dt": 0.02, "mdps": [MDP], "policies": policies}
                ],
            }
        ],
    }
    (output / "manifest.json").write_text(json.dumps(document), encoding="utf-8")
    (output / "assets").mkdir()
    (output / "assets" / "index.js").write_text("viewer", encoding="utf-8")
    (output / "index.html").write_text("viewer", encoding="utf-8")


def main() -> int:
    # Invoked as the backend invokes the build: the script, then its spec.
    spec = json.loads(Path(sys.argv[-1]).read_text(encoding="utf-8"))
    output = Path(spec["output"])
    # What the test wants to know about how it was run.
    (output / "ran.json").write_text(
        json.dumps({"cwd": os.getcwd(), "launch": os.environ.get("MJSWAN_NO_LAUNCH")}), encoding="utf-8"
    )
    if os.environ.get("STAND_IN_FAIL"):
        print("Traceback (most recent call last):", file=sys.stderr)
        print(
            "TypeError: StridedHistory.__init__() got an unexpected keyword argument 'biased'",
            file=sys.stderr,
        )
        return 1
    if os.environ.get("STAND_IN_REFUSE"):
        print("RoboSim_BUILD_FAILED " + json.dumps({"reason": REFUSAL}, ensure_ascii=False), flush=True)
        return 1
    if os.environ.get("STAND_IN_WARN"):
        for where, text in WARNINGS:
            print("RoboSim_BUILD_WARNING " + json.dumps({"text": text, "where": where}), flush=True)
    write_bundle(output, spec["task"], spec["project"], bool(spec["policy"]))
    print(
        "RoboSim_BUILD_OK "
        + json.dumps({"task": spec["task"], "policy": bool(spec["policy"]), **REPORT}, ensure_ascii=False),
        flush=True,
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
