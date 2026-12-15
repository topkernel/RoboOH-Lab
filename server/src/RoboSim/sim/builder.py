"""Writing scene bundles in mjswan's document format.

A bundle is a directory served under `/sim/<build_id>/`:

    manifest.json                    mjswan's document (what it loads and how)
    RoboSim.json                      RoboSim's own scene metadata (see models.py)
    <project>/<scene>/scene.mjz      the MJCF tree as one ZIP
    <project>/<scene>/policy/*.onnx  the policies

Facts this relies on were read from mjswan 0.14.0's source (`src/manifest/index.ts`,
`core/utils/mjzLoader.ts`): the document lives at the root as `manifest.json` with a `format`
number; paths under a scene are relative to `<project-id>/<scene-id>/`; a `.mjz` is the zipped
MJCF tree whose single top-level `.xml` is the entry point.
"""

from __future__ import annotations

import io
import json
import zipfile
from collections.abc import Iterator
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from ..store import atomic_write_text
from .models import RoboSimBuild

#: File types MuJoCo can reference from an MJCF; nothing else is worth shipping.
MJCF_ASSET_SUFFIXES = frozenset({".xml", ".stl", ".obj", ".msh", ".png", ".jpg", ".skn", ".spz"})
#: mjswan refuses a document whose format is newer than its reader; 11 is what 0.14.0 reads.
DOCUMENT_FORMAT = 11
#: The mjswan release whose manifest schema this writer targets.
MJSWAN_VERSION = "0.14.0"


def zip_mjz(mjcf_dir: Path, *, main_xml: str = "scene.xml") -> bytes:
    """The MJCF tree as a `.mjz`: the entry point first, then every file MuJoCo can reference."""
    main = mjcf_dir / main_xml
    if not main.is_file():
        raise FileNotFoundError(f"场景入口不存在：{main}")
    files = {main_xml: main.read_bytes()}
    for path in sorted(mjcf_dir.rglob("*")):
        if not path.is_file() or path == main or path.suffix.lower() not in MJCF_ASSET_SUFFIXES:
            continue
        if any(part.startswith(".") for part in path.relative_to(mjcf_dir).parts):
            continue
        files[path.relative_to(mjcf_dir).as_posix()] = path.read_bytes()
    return zip_files(files, first=main_xml)


def zip_files(files: dict[str, bytes], *, first: str) -> bytes:
    """`files` as a ZIP, with `first` written at the top so a reader that takes the first
    entry finds the entry point."""
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr(first, files[first])
        for name, content in sorted(files.items()):
            if name != first:
                archive.writestr(name, content)
    return buffer.getvalue()


@dataclass(frozen=True)
class Builtin:
    """A built-in scene bundle, generated rather than committed."""

    build: RoboSimBuild
    document: dict[str, Any]
    policies: dict[str, bytes]
    #: The MJCF tree as {archive name: bytes}, its entry point named `scene.xml`.
    mjz: dict[str, bytes] = field(default_factory=dict)

    @property
    def scene_files(self) -> list[str]:
        """What must exist on disk for the bundle to count as written."""
        return [
            name
            for project in self.document["projects"]
            for scene in project["scenes"]
            for name in ["scene.mjz", *[f"policy/{policy['id']}.onnx" for policy in scene["policies"]]]
        ]


def write_manifest_bundle(
    out_dir: Path,
    *,
    robosim: RoboSimBuild,
    document: dict[str, Any],
    mjz: bytes,
    policies: dict[str, bytes],
) -> None:
    """Write a complete bundle into `out_dir` (replacing whatever bundle was there)."""
    out_dir.mkdir(parents=True, exist_ok=True)
    for project in document["projects"]:
        for scene in project["scenes"]:
            hold_on_termination(scene)
    atomic_write_text(out_dir / "manifest.json", json.dumps(document, ensure_ascii=False, indent=1))
    atomic_write_text(out_dir / "RoboSim.json", robosim.model_dump_json(indent=2))
    for project in document["projects"]:
        for scene in project["scenes"]:
            scene_dir = out_dir / project["id"] / scene["id"]
            scene_dir.mkdir(parents=True, exist_ok=True)
            (scene_dir / "scene.mjz").write_bytes(mjz)
            policy_dir = scene_dir / "policy"
            policy_dir.mkdir(exist_ok=True)
            for policy in scene.get("policies", []):
                policy_id = policy["id"]
                if policy_id in policies:
                    (policy_dir / f"{policy_id}.onnx").write_bytes(policies[policy_id])


def hold_on_termination(scene: dict[str, Any]) -> None:
    """Have every termination in a scene hold the episode on its last frame, until a reset.

    mjlab's default is to reset the moment a termination fires, which shows a finished task
    for no time at all: the towel is folded and, in the same step, flat again. Held, the
    learner sees what the episode ended on and can open it up before the next one begins.
    What the scene sets for a term in `term_defaults` is kept.
    """
    terms = scene.setdefault("term_defaults", {}).setdefault("terminations", {})
    for mdp in scene.get("mdps", []):
        for name in _termination_names(mdp):
            terms.setdefault(name, {"on_fire": "freeze"})


def _termination_names(mdp: dict[str, Any]) -> Iterator[str]:
    """A scene's terminations by name. A bundle the Builder writes fuses them into one graph
    under `__fused__`, with a lane per term; it is the lanes that are held."""
    for name, term in mdp.get("terminations", {}).items():
        if name == "__fused__":
            yield from (lane["name"] for lane in term.get("lanes", []) if lane.get("name"))
        else:
            yield name


def hold_document(path: Path) -> bool:
    """`hold_on_termination` for every scene of a document on disk; whether there was one."""
    document = read_manifest(path)
    if document is None:
        return False
    for project in document["projects"]:
        for scene in project.get("scenes", []):
            hold_on_termination(scene)
    atomic_write_text(path, json.dumps(document, ensure_ascii=False, indent=1))
    return True


def read_manifest(path: Path) -> dict[str, Any] | None:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return None
    return data if isinstance(data, dict) and isinstance(data.get("projects"), list) else None


def document_summary(document: dict[str, Any]) -> list[dict[str, Any]]:
    """(project id, scene id, scene name, policy ids) for every scene in a mjswan document."""
    out = []
    for project in document.get("projects", []):
        for scene in project.get("scenes", []):
            out.append(
                {
                    "project_id": project.get("id"),
                    "scene_id": scene.get("id"),
                    "name": scene.get("name") or scene.get("id"),
                    "policies": [
                        {
                            "id": p.get("id"),
                            "name": p.get("name") or p.get("id"),
                            "default": bool(p.get("default")),
                        }
                        for p in scene.get("policies", [])
                    ],
                    "control_dt": scene.get("control_dt"),
                }
            )
    return out
