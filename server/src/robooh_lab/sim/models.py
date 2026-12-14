"""Scene-bundle metadata (`robooh.json`): what RoboOH-Lab needs to know about a scene.

This sits next to mjswan's own `manifest.json` and never replaces it: mjswan's document
describes *how to load* a scene, this one describes *what the scene is for* — its category,
provenance, the contract of each policy, how a person drives it, and whether it can be
recorded from or evaluated. One deliberately explicit field is `contract`: an ONNX file by
itself does not say what it observes, in which order, at what rate (see design D12).
"""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field, field_validator

#: The ways of getting a robot to act that the course names — VLA, WAM, Agent 编排 and RUA —
#: and the two beneath them all. A scene's paradigms are ids from this tuple; the page has
#: their names.
PARADIGMS = ("rule", "rl", "il", "vla", "wam", "agent", "rua")
#: How many lessons the course has.
LESSONS = 15


class ControlBinding(BaseModel):
    """What one key does. A `command` is held at `value` while the key is down; a `jog` moves
    an input continuously while it is down; a `toggle` steps an input through `values` on each press."""

    key: str  # KeyboardEvent.code, e.g. "ArrowLeft" or "KeyA"
    label: str  # shown on screen: "向左推"
    command: str  # mjswan command input id: "<group>:<input>"
    value: float = 1.0
    #: {"rate": 0.12} — the input's units per second while the key is held.
    jog: dict[str, Any] | None = None
    #: {"values": [0.9, 0.0]} — pressed once, the input takes the next value round.
    toggle: dict[str, Any] | None = None


class PolicyMeta(BaseModel):
    id: str
    name: str
    summary: str = ""
    #: What the network takes in and puts out: obs/act dims, order, control rate.
    contract: dict[str, Any] = Field(default_factory=dict)
    #: Where it came from and under which licence it is redistributed.
    source: dict[str, Any] = Field(default_factory=dict)
    #: "policy" balances or controls; "manual" only passes a person's input through; "none"
    #: applies no force at all, so a physics-only run can still report state and episodes.
    role: Literal["policy", "manual", "none"] = "policy"


class SceneMeta(BaseModel):
    id: str
    project_id: str = "robooh"
    name: str
    description: str = ""
    #: 入门 / RL 运控 / 操作臂 / 纯物理
    category: str = "其他"
    robot: str | None = None
    source: dict[str, Any] = Field(default_factory=dict)
    license: str | None = None
    tutorial: str | None = None
    policies: list[PolicyMeta] = Field(default_factory=list)
    default_policy: str | None = None
    #: Loaded for "free drive", where a person's keys become commands; `default_policy` if unset.
    manual_policy: str | None = None
    #: Keys that drive a command input while held: [{"key": "ArrowLeft", "command": "drive:push", …}]
    controls: list[ControlBinding] = Field(default_factory=list)
    #: A one-shot disturbance: {"command": "drive:push", "value": 1.0, "hold_s": 0.15}
    push: dict[str, Any] | None = None
    #: Scripted demonstration: {"interval_s": 4.0, "command": "drive:target", "values": [-0.6, 0.6]},
    #: or for a task the Sim Host performs itself: {"script": "pick_cube", "label": "抓取放置"}
    demo: dict[str, Any] | None = None
    #: How each episode starts, in words: {"summary": "杆随机向一侧倾斜 3°–11°"}
    reset: dict[str, Any] | None = None
    #: Human names for the MDP's termination terms: {"fallen": "杆子倾倒"}
    terminations: dict[str, str] = Field(default_factory=dict)
    #: What a dialogue agent (RUA) can drive: {"arms": {"cart": {"joint": "slider", …}}}
    rua: dict[str, Any] | None = None
    #: What the scene leaves out of the physics, in words, for the page to show beside the view.
    simplifications: list[str] = Field(default_factory=list)
    collectible: bool = False
    evaluable: bool = False
    control_hz: float | None = None
    #: How to record from this scene: feature names, which command group is "the action",
    #: where the action comes from ("policy": the policy's output; "ctrl": the servo targets,
    #: as for a teleoperated arm), and — for a scene with a script — how to make episodes
    #: without a person: {"script": "pick_cube", "episodes": 20}.
    record: dict[str, Any] | None = None
    #: Where the scene sits in the course and in the field, for the page's tree:
    #: {"lessons": [1, 15], "paradigms": ["rule", "rua"],
    #:  "body": {"id": "so101_dual", "name": "SO-ARM101 双臂"}}
    classification: dict[str, Any] | None = None

    @field_validator("classification")
    @classmethod
    def _classification_matches_the_course(cls, value: dict[str, Any] | None) -> dict[str, Any] | None:
        """Lessons are the course's, paradigms are its names, and a body has an id and a name."""
        if value is None:
            return None
        lessons = value.get("lessons", [])
        if not isinstance(lessons, list) or not all(
            isinstance(lesson, int) and 1 <= lesson <= LESSONS for lesson in lessons
        ):
            raise ValueError(f"lessons 应是 1–{LESSONS} 的讲次")
        paradigms = value.get("paradigms", [])
        if not isinstance(paradigms, list) or not set(paradigms) <= set(PARADIGMS):
            raise ValueError(f"paradigms 应取 {PARADIGMS} 中的值")
        body = value.get("body")
        if not isinstance(body, dict) or not body.get("id") or not body.get("name"):
            raise ValueError("body 应有 id 与 name")
        return value


class RoboohBuild(BaseModel):
    schema_version: int = 1
    id: str
    name: str
    kind: Literal["builtin", "manifest", "mjswan"] = "manifest"
    description: str = ""
    source: dict[str, Any] = Field(default_factory=dict)
    #: Bumped when a built-in scene's definition changes, so cached bundles are rebuilt.
    spec_version: str = ""
    scenes: list[SceneMeta] = Field(default_factory=list)
