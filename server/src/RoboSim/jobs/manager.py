"""The job system: queueing, process lifecycle, log streaming, persistence and recovery.

State machine (design §5.5):

    queued -> running -> completed
                 |  ^ (failed to start)
                 |  └── failed
                 ├──(non-zero exit / exception)──▶ failed
                 └──(cancel)──▶ cancelled
    queued ──(cancel)──▶ cancelled        queued|running at startup ──▶ interrupted
"""

from __future__ import annotations

import asyncio
import json
import re
import time
import traceback
from collections import deque
from collections.abc import Iterable
from pathlib import Path
from typing import Any

from pydantic import ValidationError

from ..events import EventLog
from ..platform.capabilities import CapabilityService
from ..process import env_with, kill_tree, spawn_kwargs
from ..settings import Settings
from ..store import append_jsonl, read_json, read_jsonl, write_json
from ..toolchains import ToolchainError, ToolchainRegistry
from ..util import new_id, utcnow_iso
from .executor import Executor, PlanError, Stage
from .models import ACTIVE_STATUSES, Job, JobKind, JobPhase, JobStatus

LINE_BUFFER = 4000
LOG_BATCH_LINES = 200
LOG_BATCH_INTERVAL_S = 0.25
POLL_INTERVAL_S = 2.0
MAX_EVENT_LINE = 2000

#: Which capability gates each kind, and the error code returned when it is closed.
GATE_OF_KIND: dict[JobKind, tuple[str, str]] = {
    JobKind.vla_train: ("vla_supported", "training_disabled"),
    JobKind.rl_train: ("rl_supported", "training_disabled"),
    JobKind.sim_build: ("sim_build_supported", "sim_build_disabled"),
    JobKind.dataset_export: ("dataset_export_supported", "dataset_export_disabled"),
    JobKind.vla_eval: ("eval_server_supported", "eval_disabled"),
    JobKind.rl_eval: ("eval_server_supported", "eval_disabled"),
}
#: The toolchain whose environment each kind runs in; None means the backend's own interpreter.
TOOLCHAIN_OF_KIND: dict[JobKind, str | None] = {
    JobKind.vla_train: "lerobot",
    JobKind.rl_train: "mjlab",
    JobKind.dry_run: None,
}

_LINE_SPLIT = re.compile(r"[\r\n]+")
#: Paradigm names accepted by `POST /api/jobs`, besides the explicit job-kind names.
PARADIGM_BY_NAME = {
    "vla": JobKind.vla_train,
    "rl": JobKind.rl_train,
    "sim": JobKind.sim_build,
    "dataset": JobKind.dataset_export,
    "dry": JobKind.dry_run,
}


class JobError(Exception):
    def __init__(self, code: str, reason: str, status_code: int = 400, fix: str | None = None) -> None:
        super().__init__(reason)
        self.code, self.reason, self.status_code, self.fix = code, reason, status_code, fix

    def body(self) -> dict[str, Any]:
        body: dict[str, Any] = {"error": self.code, "reason": self.reason}
        if self.fix:
            body["fix"] = self.fix
        return body


def format_validation_error(error: ValidationError) -> str:
    parts = []
    for item in error.errors():
        loc = ".".join(str(p) for p in item.get("loc", ())) or "(根)"
        parts.append(f"{loc}：{item.get('msg')}")
    return "；".join(parts)


class JobManager:
    def __init__(
        self, settings: Settings, registry: ToolchainRegistry, capabilities: CapabilityService
    ) -> None:
        self.settings = settings
        self.registry = registry
        self.capabilities = capabilities
        self.jobs_dir = settings.data_dir / "jobs"
        self._jobs: dict[str, Job] = {}
        self._logs: dict[str, EventLog] = {}
        self._lines: dict[str, deque[str]] = {}
        self._tasks: dict[str, asyncio.Task[None]] = {}
        self._cancel: dict[str, asyncio.Event] = {}
        self._procs: dict[str, asyncio.subprocess.Process] = {}
        self._executors: dict[JobKind, Executor] = {}
        self._accepted: dict[str, Executor] = {}
        self._slots = asyncio.Semaphore(settings.training.max_concurrent_gpu_jobs)
        self._slot_held: set[str] = set()

    # -- wiring ----------------------------------------------------------------------------------
    def register(self, *executors: Executor) -> None:
        for executor in executors:
            executor.capabilities = self.capabilities
            self._executors[executor.kind] = executor

    def registered(self) -> list[Executor]:
        """Every executor there is, by job kind: what `/api/jobs/schema` describes."""
        return [self._executors[kind] for kind in sorted(self._executors, key=lambda kind: kind.value)]

    def executor_for(self, paradigm: str) -> Executor:
        """The executor for a `POST /api/jobs` paradigm ("vla" / "rl"), or the kind name itself."""
        kind = PARADIGM_BY_NAME.get(paradigm)
        if kind is None:
            try:
                kind = JobKind(paradigm)
            except ValueError as exc:
                raise JobError("unknown_paradigm", f"未知的训练类型：{paradigm}", 422) from exc
        executor = self._executors.get(kind)
        if executor is None:
            raise JobError("unknown_kind", f"没有注册 {kind.value} 的执行器", 500)
        return executor

    def toolchain_name(self, kind: JobKind) -> str | None:
        executor = self._executors.get(kind)
        return getattr(executor, "toolchain_name", None) or TOOLCHAIN_OF_KIND.get(kind)

    # -- lifecycle -------------------------------------------------------------------------------
    async def load(self) -> list[Job]:
        """Reload records from disk. Anything that was still active was cut off by the restart."""
        self.jobs_dir.mkdir(parents=True, exist_ok=True)
        recovered: list[Job] = []
        for path in sorted(self.jobs_dir.glob("*/job.json")):
            try:
                job = Job.model_validate(read_json(path))
            except Exception:
                continue
            if job.status in ACTIVE_STATUSES:
                job.status = JobStatus.interrupted
                job.error = "后端重启时该作业仍在运行，已被中断"
                job.finished_at = utcnow_iso()
                job.pid = None
                self._persist(job)
                recovered.append(job)
            self._jobs[job.id] = job
            self._logs[job.id] = EventLog()
            self._lines[job.id] = deque(maxlen=LINE_BUFFER)
        return recovered

    async def shutdown(self) -> None:
        for job_id in list(self._tasks):
            self._cancel.setdefault(job_id, asyncio.Event()).set()
        for proc in list(self._procs.values()):
            await kill_tree(proc, grace_s=self.settings.training.cancel_grace_s)
        tasks = [t for t in self._tasks.values() if not t.done()]
        if tasks:
            await asyncio.wait(tasks, timeout=15)

    def get(self, job_id: str) -> Job:
        job = self._jobs.get(job_id)
        if job is None:
            raise JobError("job_not_found", f"没有这个作业：{job_id}", 404)
        return job

    def find(self, job_id: str) -> Job | None:
        return self._jobs.get(job_id)

    def list(self, status: str | None = None, kind: str | None = None) -> list[Job]:
        jobs = sorted(self._jobs.values(), key=lambda j: j.created_at, reverse=True)
        if status:
            jobs = [j for j in jobs if j.status == status]
        if kind:
            jobs = [j for j in jobs if j.kind == kind]
        return jobs

    def log(self, job_id: str) -> EventLog:
        if job_id not in self._logs:
            self.get(job_id)  # raises JobError for an unknown id
            self._logs[job_id] = EventLog()
        return self._logs[job_id]

    def job_dir(self, job: Job) -> Path:
        return self.jobs_dir / job.id

    # -- submission -----------------------------------------------------------------------------
    async def submit(self, executor: Executor, config: dict[str, Any], *, force: bool = False) -> Job:
        try:
            normalized = executor.validate(config)
        except ValidationError as exc:
            raise JobError("invalid_config", format_validation_error(exc), 422) from exc

        gate = GATE_OF_KIND.get(executor.kind)
        if gate and not force:
            caps = await self.capabilities.get()
            if not getattr(caps, gate[0]):
                reason_field = gate[0].replace("_supported", "_reason")
                fix_field = gate[0].replace("_supported", "_fix")
                raise JobError(
                    gate[1],
                    getattr(caps, reason_field) or "本机不支持该功能",
                    403,
                    getattr(caps, fix_field, None),
                )

        job = Job(
            id=new_id("job"),
            kind=executor.kind,
            paradigm=executor.paradigm,
            title=executor.title(normalized),
            config=normalized,
            created_at=utcnow_iso(),
            uses_gpu=executor.uses_gpu(normalized),
        )
        self.job_dir(job).mkdir(parents=True, exist_ok=True)
        job.output_dir = str(self.job_dir(job))
        self._jobs[job.id] = job
        self._logs[job.id] = EventLog()
        self._lines[job.id] = deque(maxlen=LINE_BUFFER)
        self._cancel[job.id] = asyncio.Event()
        self._accepted[job.id] = executor
        self._persist(job)
        self.log(job.id).publish("status", self.status_payload(job))
        self._tasks[job.id] = asyncio.create_task(self._run(job.id), name=f"job:{job.id}")
        return job

    async def cancel(self, job_id: str) -> Job:
        job = self.get(job_id)
        if job.is_terminal:
            raise JobError("job_not_active", "该作业已经结束，无法取消", 409)
        self._cancel.setdefault(job_id, asyncio.Event()).set()
        proc = self._procs.get(job_id)
        if proc is not None:
            await kill_tree(proc, grace_s=self.settings.training.cancel_grace_s)
        task = self._tasks.get(job_id)
        if task is not None:
            try:
                await asyncio.wait_for(
                    asyncio.shield(task), timeout=self.settings.training.cancel_grace_s + 10
                )
            except TimeoutError:
                task.cancel()
        return self.get(job_id)

    async def delete(self, job_id: str, purge: bool = False) -> None:
        job = self.get(job_id)
        if job.is_active:
            raise JobError("job_not_terminal", "作业仍在运行，请先取消再删除", 409)
        self._jobs.pop(job_id, None)
        self._accepted.pop(job_id, None)
        self._logs.pop(job_id, None)
        self._lines.pop(job_id, None)
        if purge:
            import shutil

            shutil.rmtree(self.job_dir(job), ignore_errors=True)
        else:
            path = self.job_dir(job) / "job.json"
            if path.is_file():
                path.unlink()

    # -- reads -----------------------------------------------------------------------------------
    def lines(self, job_id: str, offset: int = 0, limit: int = 500) -> dict[str, Any]:
        self.get(job_id)
        ring = self._lines.get(job_id) or deque()
        total = len(ring)
        offset = max(0, min(offset, total))
        chunk = list(ring)[offset : offset + max(0, limit)]
        return {"lines": chunk, "offset": offset, "total": total}

    def metrics_snapshot(
        self, job_id: str, after_step: int | None = None, limit: int = 50_000
    ) -> dict[str, Any]:
        job = self.get(job_id)
        path = self.job_dir(job) / "metrics.jsonl"
        points = [p for p in read_jsonl(path) if after_step is None or p.get("step", 0) > after_step]
        truncated = len(points) > limit
        return {"points": points[-limit:], "truncated": truncated, "summary": job.metrics}

    def media(self, job_id: str) -> list[dict[str, Any]]:
        job = self.get(job_id)
        root = self.job_dir(job).resolve()
        found: list[dict[str, Any]] = []
        for pattern in ("*.mp4", "*.gif", "*.webm", "*.png", "*.jpg"):
            for path in sorted(root.rglob(pattern)):
                if any(part.startswith(".") for part in path.relative_to(root).parts):
                    continue
                found.append(
                    {
                        "name": str(path.relative_to(root)),
                        "size_bytes": path.stat().st_size,
                        "kind": "video" if path.suffix in (".mp4", ".webm", ".gif") else "image",
                    }
                )
        return found

    def media_path(self, job_id: str, name: str) -> Path:
        job = self.get(job_id)
        root = self.job_dir(job).resolve()
        path = (root / name).resolve()
        if not path.is_relative_to(root) or not path.is_file():
            raise JobError("media_not_found", "没有这个媒体文件", 404)
        return path

    # -- running ---------------------------------------------------------------------------------
    async def _run(self, job_id: str) -> None:
        job = self._jobs[job_id]
        log = self._logs[job_id]
        held_slot = False
        try:
            # The executor that validated this job's config, not whatever is registered now.
            executor = self._accepted.pop(job_id, None) or self._executors.get(job.kind)
            if executor is None:
                self._finish(job, JobStatus.failed, f"没有注册 {job.kind.value} 的执行器")
                return
            cancel = self._cancel.setdefault(job_id, asyncio.Event())
            if job.uses_gpu:
                # Waiting here is what "queued" means: another job holds the GPU.
                await self._slots.acquire()
                held_slot = True
                self._slot_held.add(job_id)
            if cancel.is_set():
                self._finish(job, JobStatus.cancelled, "已在排队中被取消")
                return
            job.status, job.started_at, job.phase = (
                JobStatus.running,
                utcnow_iso(),
                JobPhase.provisioning,
            )
            self._persist(job)
            log.publish("status", self.status_payload(job))

            state = executor.create_state(job.config)
            try:
                stages = await executor.plan(job_id, job.config, self.job_dir(job))
            except PlanError as exc:
                self._finish(job, JobStatus.failed, str(exc))
                return
            except ValidationError as exc:
                self._finish(job, JobStatus.failed, format_validation_error(exc))
                return
            if not stages:
                self._finish(job, JobStatus.failed, "执行器没有给出任何要运行的阶段")
                return
            job.stages = [stage.as_dict() for stage in stages]
            self._persist(job)
            log.publish("status", {**self.status_payload(job), "detail": "planned", "stages": job.stages})

            for index, stage in enumerate(stages):
                if cancel.is_set():
                    self._finish(job, JobStatus.cancelled, "已取消")
                    return
                job.phase, job.error = stage.phase, None
                job.env_overrides = dict(stage.env)
                try:
                    env = await self._stage_env(executor, stage)
                    proc = await asyncio.create_subprocess_exec(
                        *stage.argv,
                        cwd=str(stage.cwd) if stage.cwd else None,
                        env=env,
                        stdout=asyncio.subprocess.PIPE,
                        stderr=asyncio.subprocess.STDOUT,
                        limit=1 << 20,
                        **spawn_kwargs(),
                    )
                except (OSError, ToolchainError, ValueError) as exc:
                    self._finish(job, JobStatus.failed, f"无法启动 {stage.label or stage.argv[0]}：{exc}")
                    return
                self._procs[job_id] = proc
                job.argv, job.cwd, job.pid = (
                    stage.argv,
                    str(stage.cwd) if stage.cwd else None,
                    proc.pid,
                )
                self._persist(job)
                log.publish(
                    "status",
                    {
                        **self.status_payload(job),
                        "detail": "stage",
                        "stage": stage.name,
                        "stage_index": index,
                        "stage_count": len(stages),
                        "label": stage.label,
                    },
                )
                exit_code = await self._pump(job, proc, log, executor, state, stage, cancel)
                self._procs.pop(job_id, None)
                job.exit_code, job.pid = exit_code, None
                if cancel.is_set():
                    # Stopped on purpose, perhaps hours in: the checkpoints it saved are still its own.
                    await self._keep_what_it_left(job, executor, state)
                    self._finish(job, JobStatus.cancelled, "已取消")
                    return
                if exit_code != 0:
                    await self._keep_what_it_left(job, executor, state)
                    self._finish(
                        job,
                        JobStatus.failed,
                        f"阶段“{stage.label or stage.name}”以退出码 {exit_code} 结束",
                    )
                    return

            job.phase = JobPhase.finalizing
            log.publish("status", self.status_payload(job))
            artifacts = await executor.finalize(self.job_dir(job), job.config, state, True)
            job.artifacts = {**job.artifacts, **artifacts}
            self._finish(job, JobStatus.completed, None)
        except asyncio.CancelledError:
            proc = self._procs.pop(job_id, None)
            if proc is not None:
                await kill_tree(proc, grace_s=2.0)
            self._finish(job, JobStatus.cancelled, "已取消")
            raise
        except Exception as exc:  # pragma: no cover - defensive: a bug must not wedge the queue
            log.publish("error", {"detail": "internal", "traceback": traceback.format_exc()[-4000:]})
            self._finish(job, JobStatus.failed, f"平台内部错误：{exc!r}")
        finally:
            self._procs.pop(job_id, None)
            if held_slot:
                self._slots.release()
                self._slot_held.discard(job_id)
            self._tasks.pop(job_id, None)
            self._accepted.pop(job_id, None)

    async def _keep_what_it_left(self, job: Job, executor: Executor, state: Any) -> None:
        """Record what a job that did not get through left behind, without letting a fault in the
        executor's reading hide why the job ended."""
        try:
            artifacts = await executor.finalize(self.job_dir(job), job.config, state, False)
        except Exception as exc:
            job.warnings.append(f"整理作业留下的文件时出错：{exc!r}")
            return
        job.artifacts = {**job.artifacts, **(artifacts or {})}

    async def _stage_env(self, executor: Executor, stage: Stage) -> dict[str, str]:
        name = (
            stage.toolchain
            or getattr(executor, "toolchain_name", None)
            or TOOLCHAIN_OF_KIND.get(executor.kind)
        )
        if name is None:
            return env_with(None, stage.env)
        return await executor.toolchain_env(name, stage.env)

    async def _pump(
        self,
        job: Job,
        proc: asyncio.subprocess.Process,
        log: EventLog,
        executor: Executor,
        state: Any,
        stage: Stage,
        cancel: asyncio.Event,
    ) -> int:
        """Stream the child's output until it exits. Returns its exit code.

        Output is handled three ways at once: every line goes to the on-disk log and an
        in-memory ring (for `/logs`), batches of lines go out as `log` events, and each line is
        offered to the executor's parser for metrics and status events. A separate loop polls
        the executor between lines (TensorBoard records appear without any console output) and
        raises a non-fatal warning when the child goes quiet for too long.
        """
        ring = self._lines[job.id]
        job_dir = self.job_dir(job)
        metrics_path = job_dir / "metrics.jsonl"
        pending: list[str] = []
        last_flush = time.monotonic()
        last_output = time.monotonic()
        stall_warned = False

        def flush(force: bool = False) -> None:
            nonlocal pending, last_flush
            if pending and (force or time.monotonic() - last_flush >= LOG_BATCH_INTERVAL_S):
                log.publish("log", {"stream": "stdout", "lines": pending})
                pending, last_flush = [], time.monotonic()

        def handle(line: str, raw: Any) -> None:
            nonlocal pending, last_output
            if not line:
                return
            last_output = time.monotonic()
            ring.append(line)
            raw.write(line + "\n")
            pending.append(line[:MAX_EVENT_LINE])
            if len(pending) >= LOG_BATCH_LINES:
                flush(force=True)
            for event in executor.parse_line(state, "stdout", line, stage.name):
                self._handle_event(job, log, metrics_path, event)

        async def read_output(raw: Any) -> None:
            assert proc.stdout is not None
            buffer = ""
            while True:
                chunk = await proc.stdout.read(65536)
                if not chunk:
                    break
                buffer += chunk.decode("utf-8", errors="replace")
                if len(buffer) > 1 << 20:
                    # Pathological input (binary noise, an endless progress bar): keep the tail.
                    buffer = buffer[-4096:]
                pieces = _LINE_SPLIT.split(buffer)
                buffer = pieces.pop()
                for piece in pieces:
                    handle(piece, raw)
            handle(buffer, raw)

        async def poll_loop() -> None:
            nonlocal stall_warned
            while proc.returncode is None:
                await asyncio.sleep(POLL_INTERVAL_S)
                flush()
                for event in await executor.poll(job_dir, state, stage.name):
                    self._handle_event(job, log, metrics_path, event)
                stall = self.settings.training.stall_warn_s
                quiet = time.monotonic() - last_output
                if not stall_warned and stall > 0 and quiet > stall:
                    stall_warned = True
                    reason = (
                        f"已经 {int(quiet)} 秒没有任何输出。训练可能卡住了，也可能正在下载数据或编译内核；"
                        "平台不会因此终止作业。"
                    )
                    job.warnings.append(reason)
                    log.publish("warning", {"detail": "stalled", "seconds": int(quiet), "reason": reason})

        with open(job_dir / "stdout.log", "a", encoding="utf-8") as raw:
            reader = asyncio.create_task(read_output(raw))
            poller = asyncio.create_task(poll_loop())
            try:
                exit_code = await proc.wait()
            finally:
                await reader
                poller.cancel()
                flush(force=True)
                raw.flush()
        # Records that arrive without a line of output (TensorBoard's) are only read while the
        # process lives: read once more now that it has stopped, for the last few seconds' worth.
        try:
            last = await executor.poll(job_dir, state, stage.name)
        except Exception:  # a reader's fault must not turn a finished stage into a failed one
            last = (
                {"type": "error", "data": {"detail": "poll", "traceback": traceback.format_exc()[-2000:]}},
            )
        for event in last:
            self._handle_event(job, log, metrics_path, event)
        return exit_code if exit_code is not None else -1

    def _handle_event(self, job: Job, log: EventLog, metrics_path: Path, event: dict[str, Any]) -> None:
        kind, data = event.get("type"), event.get("data") or {}
        if kind == "metric":
            self._record_metric(job, metrics_path, data)
            log.publish("metrics", {"points": [data]})
        elif kind == "metrics":
            for point in data.get("points", []):
                self._record_metric(job, metrics_path, point)
            log.publish("metrics", {"points": data.get("points", [])})
        elif kind == "status":
            log.publish("status", {**self.status_payload(job), **data})
        elif kind == "checkpoint":
            job.artifacts["checkpoints"] = int(job.artifacts.get("checkpoints", 0)) + 1
            log.publish("checkpoint", data)
        elif kind == "warning":
            # Each one goes out as it comes; the job's own list keeps each warning once, however
            # many places it was raised from (one warning of a build comes from four).
            reason = str(data.get("reason") or data.get("detail"))
            if reason not in job.warnings:
                job.warnings.append(reason)
            log.publish("warning", data)
        else:
            log.publish(str(kind), data)

    def _record_metric(self, job: Job, metrics_path: Path, point: dict[str, Any]) -> None:
        record = {
            "step": point.get("step"),
            "name": point.get("name"),
            "value": point.get("value"),
            "timestamp": point.get("timestamp") or time.time(),
            "source": point.get("source", "stdout"),
        }
        append_jsonl(metrics_path, record)
        summary = job.metrics
        summary["count"] = int(summary.get("count", 0)) + 1
        latest = dict(summary.get("latest") or {})
        latest[str(record["name"])] = record["value"]
        summary["latest"] = latest
        step = record["step"]
        if step is not None:
            summary["last_step"] = max(int(step), int(summary.get("last_step") or 0))
        job.metrics = summary

    def status_payload(self, job: Job) -> dict[str, Any]:
        return {
            "job_id": job.id,
            "kind": job.kind.value,
            "status": job.status.value,
            "phase": job.phase.value,
            "metrics": job.metrics,
            "progress": job.progress,
            "error": job.error,
        }

    def _finish(self, job: Job, status: JobStatus, error: str | None) -> None:
        job.status, job.error, job.finished_at = status, error, utcnow_iso()
        job.pid = None
        self._persist(job)
        log = self._logs.get(job.id)
        if log is not None:
            log.publish("status", self.status_payload(job))

    def _persist(self, job: Job) -> None:
        write_json(self.job_dir(job) / "job.json", json.loads(job.model_dump_json()))


def active_payload(manager: JobManager) -> Iterable[dict[str, Any]]:
    for job in manager.list():
        if job.is_active:
            yield manager.status_payload(job)
