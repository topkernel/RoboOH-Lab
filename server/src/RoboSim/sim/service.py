"""Scene bundles: the registry the four benches pick scenes from."""

from __future__ import annotations

import re
import shutil
from pathlib import Path
from typing import Any

from ..process import env_with, run_capture
from ..settings import Settings
from ..store import atomic_write_text, read_json
from . import builtin
from .builder import document_summary, read_manifest, write_manifest_bundle, zip_files
from .models import RoboSimBuild, SceneMeta
from .task_build import (
    BUILD_ENV,
    BUILD_TIMEOUT_S,
    TaskBuild,
    TaskImport,
    bundle_metadata,
    ensure_overlay,
    failure_of,
    finish_bundle,
    reported_of,
    stage_argv,
    warnings_of,
)

BUILD_ID = re.compile(r"^[a-z0-9][a-z0-9_-]{0,63}$")


class SimError(Exception):
    def __init__(self, code: str, reason: str, status_code: int = 400) -> None:
        super().__init__(reason)
        self.code, self.reason, self.status_code = code, reason, status_code


class SimService:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.builds_dir = settings.data_dir / "sim" / "builds"
        self._cache: dict[str, RoboSimBuild] | None = None

    # -- built-ins -------------------------------------------------------------------------------
    def ensure_builtins(self) -> list[str]:
        """Materialise the built-in scenes on first run, and again whenever their spec changes.

        They are generated into the data directory rather than committed, so the repository
        ships only sources (an MJCF file and a few constants), not build products.
        """
        self.builds_dir.mkdir(parents=True, exist_ok=True)
        written: list[str] = []
        for bundle in builtin.builtins():
            build, document = bundle.build, bundle.document
            target = self.builds_dir / build.id
            existing = read_json(target / "RoboSim.json") or {}
            complete = all(
                (target / project["id"] / scene["id"] / name).is_file()
                for project in document["projects"]
                for scene in project["scenes"]
                for name in ["scene.mjz", *[f"policy/{p['id']}.onnx" for p in scene["policies"]]]
            )
            if existing.get("spec_version") == build.spec_version and complete:
                continue
            staging = target.with_name(target.name + ".tmp")
            shutil.rmtree(staging, ignore_errors=True)
            write_manifest_bundle(
                staging,
                robosim=build,
                document=document,
                mjz=zip_files(bundle.mjz, first="scene.xml"),
                policies=bundle.policies,
            )
            shutil.rmtree(target, ignore_errors=True)
            staging.replace(target)
            self._cache = None
            written.append(build.id)
        return written

    # -- registry --------------------------------------------------------------------------------
    def refresh(self) -> None:
        self._cache = None

    def list_builds(self) -> list[RoboSimBuild]:
        if self._cache is None:
            builds: dict[str, RoboSimBuild] = {}
            if self.builds_dir.is_dir():
                for path in sorted(self.builds_dir.glob("*/RoboSim.json")):
                    try:
                        build = RoboSimBuild.model_validate(read_json(path))
                    except Exception:
                        continue
                    builds[build.id] = build
            self._cache = builds
        # Built-ins first, then everything else by name.
        return sorted(self._cache.values(), key=lambda b: (b.kind != "builtin", b.name))

    def get(self, build_id: str) -> RoboSimBuild:
        if not BUILD_ID.match(build_id):
            raise SimError("invalid_build_id", "非法的场景包 ID", 404)
        for build in self.list_builds():
            if build.id == build_id:
                return build
        raise SimError("build_not_found", f"没有这个场景包：{build_id}", 404)

    def build_dir(self, build_id: str) -> Path:
        self.get(build_id)
        return self.builds_dir / build_id

    @property
    def overlay_dir(self) -> Path:
        """Where mjswan is kept for builds, outside every environment the user owns."""
        return self.settings.data_dir / "toolchains" / "mjswan-py"

    # -- built from a task -----------------------------------------------------------------------
    async def import_task(self, request: TaskImport) -> RoboSimBuild:
        """Build a bundle from an RL task with mjswan's Builder (see task_build.py), replacing
        whatever build carries that id.

        Built into `<id>.tmp` and swapped in once it is whole and described, so a build that
        fails leaves no half of a bundle behind, and the one that was there keeps being served.
        The script and its spec stay in `<id>.build`: the record of what exactly ran.
        """
        if not BUILD_ID.match(request.build_id):
            raise SimError("invalid_build_id", "非法的场景包 ID")
        if request.python is None:
            raise SimError("no_python", "没有指明任务所在环境的 python")
        if request.policy is not None and not request.policy.is_file():
            raise SimError("policy_not_found", f"找不到策略文件：{request.policy}")
        if request.repo is not None and not request.repo.is_dir():
            raise SimError("task_repo_not_found", f"找不到任务仓库：{request.repo}")
        target = self.builds_dir / request.build_id
        staging = target.with_name(target.name + ".tmp")
        shutil.rmtree(staging, ignore_errors=True)
        staging.mkdir(parents=True)
        overlay = await ensure_overlay(self.overlay_dir, request.python)
        spec = TaskBuild(
            task=request.task,
            repo=request.repo,
            policy=request.policy,
            project=request.project,
            base_path=self.url_for(request.build_id),
        ).spec(output=staging, overlay=overlay)
        argv = stage_argv(request.python, target.with_name(target.name + ".build"), spec)
        result = await run_capture(
            argv, timeout=BUILD_TIMEOUT_S, cwd=request.repo, env=env_with(None, BUILD_ENV)
        )
        document = finish_bundle(staging) if result.returncode == 0 else {}
        if not document:
            shutil.rmtree(staging, ignore_errors=True)
            raise SimError(
                "task_build_failed",
                f"mjswan 没能从任务「{request.task}」构建场景包：{failure_of(result)}",
                500,
            )
        build = bundle_metadata(document, request, warnings_of(result), reported_of(result))
        atomic_write_text(staging / "RoboSim.json", build.model_dump_json(indent=2))
        shutil.rmtree(target, ignore_errors=True)
        staging.replace(target)
        self.refresh()
        return build

    def url_for(self, build_id: str) -> str:
        return f"/sim/{build_id}/"

    def document(self, build_id: str) -> dict[str, Any] | None:
        return read_manifest(self.build_dir(build_id) / "manifest.json")

    def scenes(self) -> list[dict[str, Any]]:
        """Every scene of every bundle, flattened for the pickers."""
        out: list[dict[str, Any]] = []
        for build in self.list_builds():
            document = self.document(build.id) or {}
            described = {(s["project_id"], s["scene_id"]): s for s in document_summary(document)}
            for scene in build.scenes:
                meta = SceneMeta.model_validate(scene).model_dump()
                doc = described.get((meta["project_id"], meta["id"]), {})
                out.append(
                    {
                        **meta,
                        "scene_key": f"{build.id}:{meta['project_id']}:{meta['id']}",
                        "build_id": build.id,
                        "build_name": build.name,
                        "kind": build.kind,
                        "url": self.url_for(build.id),
                        "control_dt": doc.get("control_dt"),
                        "document_policies": doc.get("policies", []),
                    }
                )
            # A bundle built by the mjswan Builder may carry scenes our metadata does not describe.
            for doc_scene in document_summary(document):
                key = (doc_scene["project_id"], doc_scene["scene_id"])
                if any((s.project_id, s.id) == key for s in build.scenes):
                    continue
                out.append(
                    {
                        "id": doc_scene["scene_id"],
                        "project_id": doc_scene["project_id"],
                        "name": doc_scene["name"],
                        "category": "其他",
                        "description": "",
                        "policies": [
                            {
                                "id": p["id"],
                                "name": p["name"],
                                "role": "policy",
                                "contract": {},
                                "summary": "",
                                "source": {},
                            }
                            for p in doc_scene["policies"]
                        ],
                        "default_policy": next(
                            (p["id"] for p in doc_scene["policies"] if p["default"]), None
                        ),
                        "controls": [],
                        "push": None,
                        "demo": None,
                        "collectible": False,
                        "evaluable": bool(doc_scene["policies"]),
                        "control_hz": (
                            round(1 / doc_scene["control_dt"]) if doc_scene.get("control_dt") else None
                        ),
                        "scene_key": f"{build.id}:{doc_scene['project_id']}:{doc_scene['scene_id']}",
                        "build_id": build.id,
                        "build_name": build.name,
                        "kind": build.kind,
                        "url": self.url_for(build.id),
                        "control_dt": doc_scene.get("control_dt"),
                        "document_policies": doc_scene["policies"],
                        "license": None,
                        "robot": None,
                        "source": {"kind": build.kind},
                        "tutorial": None,
                        "record": None,
                    }
                )
        return out

    def find_scene(self, scene_key: str) -> dict[str, Any]:
        for scene in self.scenes():
            if scene["scene_key"] == scene_key:
                return scene
        raise SimError("scene_not_found", f"没有这个场景：{scene_key}", 404)

    def summary(self) -> dict[str, Any]:
        """Counts the capability declaration needs (design §5.4)."""
        scenes = self.scenes()
        return {
            "total": len(scenes),
            "builds": len(self.list_builds()),
            "with_policy": sum(1 for s in scenes if any(p.get("role") == "policy" for p in s["policies"])),
            "collectible": sum(1 for s in scenes if s["collectible"]),
            "evaluable": sum(1 for s in scenes if s["evaluable"]),
        }
