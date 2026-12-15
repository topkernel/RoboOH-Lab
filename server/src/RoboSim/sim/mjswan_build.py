"""Replay builds: turn a trained checkpoint into a scene bundle the browser can run.

The conversion is mjswan's Builder's job, run by the script in `sim/task_build.py` inside the
task's own environment. This executor decides what to build and where it runs, and describes
the result for the benches.

Building was exercised on 2026-12-14, with a Jumper policy trained on this machine's CPU: the
command lines and the bundle that came out are what `sim/task_build.py` records.
"""

from __future__ import annotations

from collections.abc import Iterable
from pathlib import Path
from typing import Any

from ..checkpoints import CheckpointService
from ..jobs.executor import Executor, PlanError, Stage
from ..jobs.models import JobKind, JobPhase, SimBuildConfig
from ..store import atomic_write_text
from .models import SceneMeta
from .service import SimService
from .task_build import (
    BUILD_ENV,
    FAILED_MARK,
    WARNING_MARK,
    TaskBuild,
    TaskImport,
    bundle_metadata,
    ensure_overlay,
    finish_bundle,
    said_in,
    stage_argv,
    task_body,
)

REPLAY_DESCRIPTION = "由训练检查点构建的回放场景。它的表现只说明策略在这个仿真里的行为。"


class SimBuildExecutor(Executor):
    kind = JobKind.sim_build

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

    async def resolve(self, build_id: str, cfg: SimBuildConfig) -> tuple[TaskImport, str]:
        """What is to be built — the checkpoint's policy in its task — as the page should tell it,
        and the toolchain to build it in.

        Left unsaid, that is the environment the checkpoint was trained in: a task is known where
        it was defined, and mjrl-lab's are known only in its own environment."""
        if self.checkpoints is None:
            raise PlanError("检查点服务未就绪")
        checkpoint = await self.checkpoints.get(cfg.checkpoint_id)
        if not checkpoint.onnx:
            raise PlanError("该检查点不能构建回放：旁边没有导出的 ONNX 文件")
        task = cfg.task or checkpoint.task
        if not task:
            raise PlanError("不知道这个检查点对应的任务，请在提交时指定 task")
        toolchain_name = cfg.toolchain or self._trained_with(checkpoint) or "mjswan"
        repo = Path(cfg.repo).expanduser() if cfg.repo else None
        if repo is None and toolchain_name == "mjrl":
            project = self.toolchain("mjrl").settings.project
            repo = project.expanduser() if project else None
            if repo is None:
                raise PlanError("toolchains.mjrl 没有指向 mjrl-lab 仓库：设置 project 为仓库根目录")
        # A reinforcement-learning checkpoint is saved after a learning iteration — `model_150.pt`
        # is iteration 150 — and rsl_rl, the file and the contract panel all call it that; it is
        # not a step of the environment, of which there are thousands to an iteration.
        named = f"迭代 {checkpoint.step}" if checkpoint.paradigm == "rl" else f"第 {checkpoint.step} 步"
        return (
            TaskImport(
                build_id=build_id,
                name=f"回放 · {checkpoint.job_title} · {named}",
                description="由训练检查点构建的浏览器回放场景包。",
                task=task,
                repo=repo,
                policy=Path(checkpoint.onnx),
                policy_name=named,
                policy_summary="训练途中在这时存下的策略，原样导出。",
                policy_source={
                    "kind": "checkpoint",
                    "job_id": checkpoint.job_id,
                    "step": checkpoint.step,
                    "task": checkpoint.task,
                    "backend": self._backend_of(checkpoint),
                },
                project=cfg.project_name,
                scene=SceneMeta(
                    id="",
                    name="",
                    category="RL 运控",
                    robot=task_body(task)["name"],
                    description=REPLAY_DESCRIPTION,
                    classification=cfg.classification
                    or {"lessons": [], "paradigms": ["rl"], "body": task_body(task)},
                ),
            ),
            toolchain_name,
        )

    async def request(self, build_id: str, cfg: SimBuildConfig) -> TaskImport:
        request, _ = await self.resolve(build_id, cfg)
        return request

    def _backend_of(self, checkpoint: Any) -> str | None:
        """How the checkpoint's job says it was trained: "cpu", "gpu", or nothing."""
        jobs = getattr(self.checkpoints, "jobs", None)
        if jobs is None:
            return None
        try:
            job = jobs.get(checkpoint.job_id)
        except Exception:
            return None
        return job.artifacts.get("backend") or job.config.get("backend")

    def _trained_with(self, checkpoint: Any) -> str | None:
        return {"cpu": "mjrl", "gpu": "mjlab"}.get(self._backend_of(checkpoint) or "")

    async def plan(self, job_id: str, config: dict[str, Any], job_dir: Path) -> list[Stage]:
        cfg = SimBuildConfig.model_validate(config)
        request, toolchain_name = await self.resolve(job_id, cfg)
        if toolchain_name not in self.registry.items:
            raise PlanError(f"没有名为 {toolchain_name} 的工具链")
        toolchain = self.toolchain(toolchain_name)
        location = await toolchain.locate()
        if not location.ok:
            raise PlanError(location.reason or f"{toolchain_name} 环境不可用")
        python = toolchain.python()
        if python is None:
            raise PlanError(f"{toolchain_name} 环境里找不到 python")
        # The job's id is the build's id: the output directory is named after it.
        build_dir = self.sim.builds_dir / job_id
        build_dir.mkdir(parents=True, exist_ok=True)
        overlay = await ensure_overlay(self.sim.overlay_dir, python)
        spec = TaskBuild(
            task=request.task,
            repo=request.repo,
            policy=request.policy,
            project=request.project,
            base_path=self.sim.url_for(job_id),
        ).spec(output=build_dir, overlay=overlay)
        return [
            Stage(
                name="build",
                phase=JobPhase.exporting,
                argv=stage_argv(python, job_dir / "build", spec),
                # A task from a repository reads its scene from paths relative to the checkout.
                cwd=request.repo or build_dir,
                # In the environment that knows the task, not the backend's own.
                toolchain=toolchain_name,
                label="mjswan build",
                env=BUILD_ENV,
            )
        ]

    def create_state(self, config: dict[str, Any]) -> dict[str, Any]:
        return {"notes": [], "warned": [], "reported": {}}

    async def finalize(
        self, job_dir: Path, config: dict[str, Any], state: Any, succeeded: bool
    ) -> dict[str, Any]:
        if not succeeded:
            return {}
        # The job's id is the build's id: the output directory was named after it.
        build_id = job_dir.name
        build_dir = self.sim.builds_dir / build_id
        document = finish_bundle(build_dir)
        if not document:
            return {}
        # What the build said of itself, kept with the bundle for the page: what the Builder
        # and the task warned, and what the script reported at the end.
        state = state if isinstance(state, dict) else {}
        notes = list(state.get("notes") or [])
        said = {"notes": notes} if notes else {}
        try:
            request = await self.request(build_id, SimBuildConfig.model_validate(config))
        except PlanError:
            return {"build_id": build_id, "url": self.sim.url_for(build_id), **said}
        build = bundle_metadata(document, request, notes, state.get("reported") or None)
        atomic_write_text(build_dir / "RoboSim.json", build.model_dump_json(indent=2))
        self.sim.refresh()
        return {"build_id": build_id, "url": self.sim.url_for(build_id), **said}

    def parse_line(
        self, state: Any, stream: str, line: str, stage_name: str = ""
    ) -> Iterable[dict[str, Any]]:
        said = said_in(line)
        if said is None:
            if line.lstrip().startswith("Traceback (most recent call last)"):
                return [{"type": "error", "data": {"detail": "traceback", "line": line[-400:]}}]
            return ()
        mark, what = said
        if mark == WARNING_MARK:
            text = str(what.get("text", ""))
            note = f"{what.get('where', '?')}: {text}"
            # Kept for the bundle once, from the first place that warned it; said every time.
            if isinstance(state, dict) and text and text not in state.setdefault("warned", []):
                state["warned"].append(text)
                state.setdefault("notes", []).append(note)
            return [{"type": "warning", "data": {"detail": "build_warning", "reason": note}}]
        if mark == FAILED_MARK:
            reason = str(what.get("reason") or "")
            return [{"type": "error", "data": {"detail": "build_failed", "line": reason[-400:]}}]
        if isinstance(state, dict):
            state["reported"] = what
        return [{"type": "status", "data": {"detail": "build_ok", **what}}]
