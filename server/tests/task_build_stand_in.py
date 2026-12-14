"""A stand-in for the task's environment, used by test_task_build.py.

It is invoked the way the backend invokes the build — `<python> task_build.py task_build.json` —
and answers the way mjswan's Builder does: a bundle in the spec's output directory, with its
demo viewer beside it, and a marker line on stdout. With `STAND_IN_FAIL` set it fails the way
a build fails on a term it cannot trace.

The traced MDP it writes is the one a real build of `jumper.tripod` produced (sizes are one
frame's; the four 20-wide terms carry five frames each, which is the network's 411).
"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path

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
            "scale": {f"J{i}": 0.25 for i in range(20)},
            "actuator_names": [f"J{i}" for i in range(20)],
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
    "events": [
        {"name": "reset_base", "mode": "reset", "params": {"pose_range": {}}, "rand_ranges": [[-0.5, 0.5]]},
        {"name": "foot_friction", "mode": "startup", "doc": "Randomize geom friction."},
    ],
}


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
    write_bundle(output, spec["task"], spec["project"], bool(spec["policy"]))
    print("ROBOOH_BUILD_OK " + json.dumps({"task": spec["task"], "policy": bool(spec["policy"])}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
