"""Checkpoints across every job, and what can be done with each one.

Layouts were read from the sources that write them: LeRobot's `save_checkpoint` docstring
(`checkpoints/<step>/pretrained_model/model.safetensors`) and mjlab's runner (a `model_<it>.pt`
with an ONNX export beside it, under `logs/<job>/<stamp>/` from mjlab's own script and under
`logs/<model>/<task>/<stamp>/` from mjrl-lab's). Scanning happens on request rather than being
cached, so a checkpoint that a still-running or interrupted job already wrote is still discoverable.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

from pydantic import BaseModel

from .jobs.lerobot import scan_checkpoints
from .jobs.manager import JobError, JobManager
from .jobs.mjlab import scan_run
from .jobs.models import JobKind
from .platform.capabilities import VLA_BROWSER_REPLAY_BLOCKERS, CapabilityService


class Checkpoint(BaseModel):
    id: str
    job_id: str
    job_title: str
    paradigm: str
    step: int
    path: str
    weights: str
    size_bytes: int | None = None
    onnx: str | None = None
    task: str | None = None
    #: Whether, and how, this checkpoint can be watched in the browser.
    replay: dict[str, Any]


def checkpoint_id(job_id: str, step: int) -> str:
    return f"{job_id}-{step}"


def parse_checkpoint_id(value: str) -> tuple[str, int]:
    job_id, _, step = value.rpartition("-")
    if not job_id or not step.isdigit():
        raise JobError("checkpoint_not_found", f"没有这个检查点：{value}", 404)
    return job_id, int(step)


def newest_run_dir(logs: Path) -> Path | None:
    """Where a run that never said where it logs wrote: the newest directory, two or three deep,
    that holds a checkpoint — either script's layout."""
    runs = [path for pattern in ("*/*", "*/*/*") for path in logs.glob(pattern)]
    runs = [path for path in runs if path.is_dir() and any(path.glob("model_*.pt"))]
    return max(runs, key=lambda path: (path.stat().st_mtime, path.name), default=None)


class CheckpointService:
    def __init__(self, jobs: JobManager, capabilities: CapabilityService) -> None:
        self.jobs = jobs
        self.capabilities = capabilities

    async def list(self) -> list[Checkpoint]:
        caps = await self.capabilities.get()
        out: list[Checkpoint] = []
        for job in self.jobs.list():
            out.extend(self._for_job(job, caps))
        return sorted(out, key=lambda c: (c.job_id, c.step))

    async def get(self, checkpoint_id_value: str) -> Checkpoint:
        job_id, step = parse_checkpoint_id(checkpoint_id_value)
        job = self.jobs.get(job_id)
        for checkpoint in self._for_job(job, await self.capabilities.get()):
            if checkpoint.step == step:
                return checkpoint
        raise JobError("checkpoint_not_found", f"该作业没有第 {step} 步的检查点", 404)

    def _for_job(self, job: Any, caps: Any) -> list[Checkpoint]:
        job_dir = self.jobs.job_dir(job)
        found: list[Checkpoint] = []
        if job.kind == JobKind.vla_train:
            for item in scan_checkpoints(job_dir / "output"):
                found.append(
                    self._make(
                        job, item["step"], item["path"], item["weights"], item["size_bytes"], None, caps
                    )
                )
        elif job.kind == JobKind.rl_train:
            run_dir = Path(job.artifacts["run_dir"]) if job.artifacts.get("run_dir") else None
            if run_dir is None or not run_dir.is_dir():
                run_dir = newest_run_dir(job_dir / "logs")
            for item in scan_run(run_dir)["checkpoints"] if run_dir else []:
                found.append(
                    self._make(
                        job, item["step"], item["path"], item["path"], item["size_bytes"], item["onnx"], caps
                    )
                )
        return found

    def _make(
        self, job: Any, step: int, path: str, weights: str, size: int | None, onnx: str | None, caps: Any
    ) -> Checkpoint:
        if job.kind == JobKind.vla_train:
            replay: dict[str, Any] = {
                "supported": False,
                "reason": "VLA 检查点还不能在浏览器里闭环回放",
                "blockers": list(VLA_BROWSER_REPLAY_BLOCKERS),
            }
        elif onnx is None:
            replay = {"supported": False, "reason": "该检查点旁没有找到导出的 ONNX 文件"}
        elif caps is not None and not caps.sim_build_supported:
            replay = {"supported": False, "reason": caps.sim_build_reason}
        else:
            replay = {"supported": True, "reason": "可用"}
        return Checkpoint(
            id=checkpoint_id(job.id, step),
            job_id=job.id,
            job_title=job.title,
            paradigm=job.paradigm,
            step=step,
            path=path,
            weights=weights,
            size_bytes=size,
            onnx=onnx,
            task=job.config.get("task"),
            replay=replay,
        )
