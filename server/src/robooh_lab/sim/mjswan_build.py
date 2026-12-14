"""Replay builds: turn a trained mjlab checkpoint into a scene bundle the browser can run.

The conversion itself is mjswan's job; it needs mjswan, mujoco 3.11 and the task definition,
none of which the backend imports. So this executor writes a small script using the documented
`mjswan.Builder` API and runs it inside the mjswan toolchain.

Status: the API calls follow mjswan 0.14.0's documentation and the mjlab sources read for the
review, but could not be exercised here (no NVIDIA GPU, so no mjlab training to produce a
checkpoint). The script's own output is streamed into the job log, so a mismatch shows up as
a readable failure rather than a silent one. Treat the first successful run on a capable
machine as the integration check.
"""

from __future__ import annotations

import json
from collections.abc import Iterable
from pathlib import Path
from typing import Any

from ..checkpoints import CheckpointService
from ..jobs.executor import Executor, PlanError, Stage
from ..jobs.models import JobKind, JobPhase, SimBuildConfig
from .builder import document_summary, hold_document
from .models import PolicyMeta, RoboohBuild, SceneMeta
from .service import SimService

_SCRIPT = r"""
import json, sys
import onnx
import mjswan
from mjlab.tasks.registry import load_env_cfg

build_dir, base_path, task, onnx_path, project_name = sys.argv[1:6]

env_cfg = load_env_cfg(task, play=True)
builder = mjswan.Builder(base_path=base_path)
project = builder.add_project(name=project_name)
scene = project.add_mjlab_scene(task, play=True)
scene.add_policy(
    name="trained",
    policy=onnx.load(onnx_path),
    commands=env_cfg.commands,
    actions=env_cfg.actions,
    terminations=env_cfg.terminations,
    default=True,
)
builder.build(output_dir=build_dir)
print("ROBOOH_BUILD_OK " + json.dumps({"task": task}))
"""


class SimBuildExecutor(Executor):
    kind = JobKind.sim_build
    toolchain_name = "mjswan"

    def __init__(self, settings, registry, sim: SimService) -> None:
        super().__init__(settings, registry)
        self.sim = sim
        #: Wired by the app: resolves the checkpoint the build starts from.
        self.checkpoints: CheckpointService | None = None

    @property
    def model(self) -> type[SimBuildConfig]:
        return SimBuildConfig

    def title(self, config: dict[str, Any]) -> str:
        return f"回放场景包 · {config.get('checkpoint_id', '')}"

    def uses_gpu(self, config: dict[str, Any]) -> bool:
        return False  # conversion only; the GPU is free for training meanwhile

    async def plan(self, job_id: str, config: dict[str, Any], job_dir: Path) -> list[Stage]:
        cfg = SimBuildConfig.model_validate(config)
        if self.checkpoints is None:
            raise PlanError("检查点服务未就绪")
        checkpoint = await self.checkpoints.get(cfg.checkpoint_id)
        if not checkpoint.onnx:
            raise PlanError("该检查点不能构建回放：旁边没有导出的 ONNX 文件")
        task = cfg.task or checkpoint.task
        if not task:
            raise PlanError("不知道这个检查点对应的 mjlab 任务，请在提交时指定 task")
        toolchain = self.toolchain("mjswan")
        location = await toolchain.locate()
        if not location.ok:
            raise PlanError(location.reason or "mjswan 环境不可用")
        build_dir = self.sim.builds_dir / job_id
        build_dir.mkdir(parents=True, exist_ok=True)
        argv = [
            *toolchain.command([]),
            "python",
            "-c",
            _SCRIPT,
            str(build_dir),
            self.sim.url_for(job_id),
            task,
            checkpoint.onnx,
            cfg.project_name,
        ]
        return [
            Stage(
                name="build",
                phase=JobPhase.exporting,
                argv=argv,
                cwd=build_dir,
                label="mjswan build",
                env={"MJSWAN_NO_LAUNCH": "1", "PYTHONUNBUFFERED": "1"},
            )
        ]

    async def finalize(
        self, job_dir: Path, config: dict[str, Any], state: Any, succeeded: bool
    ) -> dict[str, Any]:
        if not succeeded:
            return {}
        # The job's id is the build's id: the output directory was named after it.
        build_id = job_dir.name
        # An episode built from a checkpoint ends the way the built-in ones do: on its last frame.
        hold_document(self.sim.builds_dir / build_id / "manifest.json")
        if self.checkpoints is not None:
            try:
                checkpoint = await self.checkpoints.get(SimBuildConfig.model_validate(config).checkpoint_id)
            except Exception:
                checkpoint = None
            if checkpoint is not None:
                self._describe_build(build_id, checkpoint)
        self.sim.refresh()
        return {"build_id": build_id, "url": self.sim.url_for(build_id)}

    def _describe_build(self, build_id: str, checkpoint: Any) -> None:
        """Write the RoboOH metadata for a bundle the Builder produced, so the benches can show it."""
        build_dir = self.sim.builds_dir / build_id
        document_path = build_dir / "manifest.json"
        if not document_path.is_file():
            return
        try:
            document = json.loads(document_path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            return
        scenes = [
            SceneMeta(
                id=entry["scene_id"],
                project_id=entry["project_id"],
                name=entry["name"],
                category="RL 运控",
                robot=None,
                description="由训练检查点构建的回放场景。它的表现只说明策略在这个仿真里的行为。",
                source={
                    "kind": "checkpoint",
                    "job_id": checkpoint.job_id,
                    "checkpoint_id": checkpoint.id,
                    "task": checkpoint.task,
                },
                license=None,
                policies=[
                    PolicyMeta(
                        id=p["id"],
                        name=p["name"],
                        role="policy",
                        contract={"note": "合约由 mjlab 导出时的元数据决定，此处未解析"},
                        source={"kind": "checkpoint", "job_id": checkpoint.job_id, "step": checkpoint.step},
                    )
                    for p in entry["policies"]
                ],
                default_policy=next((p["id"] for p in entry["policies"] if p["default"]), None),
                evaluable=bool(entry["policies"]),
                control_hz=round(1 / entry["control_dt"]) if entry.get("control_dt") else None,
            )
            for entry in document_summary(document)
        ]
        build = RoboohBuild(
            id=build_id,
            name=f"回放 · {checkpoint.job_title} · 第 {checkpoint.step} 步",
            kind="mjswan",
            description="由训练检查点构建的浏览器回放场景包。",
            source={"kind": "checkpoint", "job_id": checkpoint.job_id, "checkpoint_id": checkpoint.id},
            scenes=scenes,
        )
        (build_dir / "robooh.json").write_text(build.model_dump_json(indent=2), encoding="utf-8")

    def parse_line(
        self, state: Any, stream: str, line: str, stage_name: str = ""
    ) -> Iterable[dict[str, Any]]:
        if "ROBOOH_BUILD_OK" in line:
            return [{"type": "status", "data": {"detail": "build_ok"}}]
        if line.lstrip().startswith("Traceback (most recent call last)"):
            return [{"type": "error", "data": {"detail": "traceback", "line": line[-400:]}}]
        return ()
