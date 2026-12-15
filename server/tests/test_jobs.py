"""Job lifecycle through the real manager and real subprocesses (the dry-run executor)."""

from __future__ import annotations

import asyncio
import time
from pathlib import Path

import pytest

from conftest import make_capability_service, make_settings, status
from robooh_lab.events import EventLog, parse_last_event_id, sse_frame
from robooh_lab.jobs.dryrun import DryRunExecutor
from robooh_lab.jobs.lerobot import LerobotTrainExecutor
from robooh_lab.jobs.manager import JobError, JobManager
from robooh_lab.jobs.models import Job, JobKind, JobStatus
from robooh_lab.store import read_jsonl, write_json


def make_manager(settings, *, vla: bool = True, **kwargs) -> JobManager:
    caps = make_capability_service(settings, vla=vla, **kwargs)
    manager = JobManager(settings, caps.registry, caps)
    manager.register(DryRunExecutor(settings, caps.registry), LerobotTrainExecutor(settings, caps.registry))
    return manager


def test_a_warning_raised_from_several_places_is_kept_once_on_the_job(tmp_path: Path) -> None:
    manager = make_manager(make_settings(tmp_path))
    job = Job(
        id="job_w",
        kind=JobKind.dry_run,
        paradigm="dry",
        title="a build",
        status=JobStatus.running,
        config={},
        created_at="2026-12-15T00:00:00.000+00:00",
    )
    log = EventLog()
    for where in ("scene.py:66", "sim.py:252"):
        manager._handle_event(
            job,
            log,
            tmp_path / "metrics.jsonl",
            {"type": "warning", "data": {"detail": "build", "reason": "same warning", "where": where}},
        )
    # Each event goes out; the job's list keeps the warning once.
    assert job.warnings == ["same warning"]
    assert [event.data["where"] for event in log.since(0)] == ["scene.py:66", "sim.py:252"]


class GpuDryRun(DryRunExecutor):
    """The plain dry run under another name; `gpu: true` in its config makes it hold the GPU slot."""


async def wait_done(manager: JobManager, job_id: str, timeout: float = 20) -> Job:
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        job = manager.get(job_id)
        if job.is_terminal:
            return job
        await asyncio.sleep(0.02)
    raise AssertionError(f"job {job_id} did not finish: {manager.get(job_id).status}")


async def test_completed_job_streams_metrics_logs_and_persists(tmp_path: Path) -> None:
    settings = make_settings(tmp_path)
    manager = make_manager(settings)
    job = await manager.submit(manager.executor_for("dry"), {"lines": 12})
    assert job.status == JobStatus.queued and job.paradigm == "dry"
    log = manager.log(job.id)
    done = await wait_done(manager, job.id)

    assert done.status == JobStatus.completed and done.exit_code == 0 and done.error is None
    assert done.started_at and done.finished_at
    # Metric lines are 100 steps apart: line 12 is step 1200, reconstructed exactly.
    assert done.metrics["last_step"] == 1200 and done.metrics["count"] == 60
    assert done.metrics["latest"]["loss"] < 1.0 and "grad_norm" in done.metrics["latest"]
    events = log.since(0)
    types = [e.type for e in events]
    assert types[0] == "status" and "metrics" in types and "log" in types and "checkpoint" in types
    assert any(e.data.get("step") == 1000 for e in events if e.type == "checkpoint")
    assert events[-1].type == "status" and events[-1].data["status"] == "completed"
    log_lines = [line for e in events if e.type == "log" for line in e.data["lines"]]
    assert any("End of training" in line for line in log_lines)

    on_disk = manager.job_dir(done)
    persisted = Job.model_validate_json((on_disk / "job.json").read_text(encoding="utf-8"))
    assert persisted.status == JobStatus.completed and persisted.argv
    points = read_jsonl(on_disk / "metrics.jsonl")
    assert len(points) == 60 and {p["name"] for p in points} == {
        "loss",
        "grad_norm",
        "lr",
        "update_s",
        "dataloading_s",
    }
    assert points[0]["step"] == 100 and points[0]["source"] == "stdout"
    assert (on_disk / "stdout.log").read_text().count("step:") == 12
    assert manager.lines(job.id, offset=0, limit=5)["total"] >= 12
    assert manager.metrics_snapshot(job.id, after_step=1100)["points"][0]["step"] == 1200


async def test_failing_process_marks_the_job_failed_with_its_exit_code(tmp_path: Path) -> None:
    settings = make_settings(tmp_path)
    manager = make_manager(settings)
    job = await manager.submit(manager.executor_for("dry"), {"lines": 10, "script": "fail"})
    done = await wait_done(manager, job.id)
    assert done.status == JobStatus.failed and done.exit_code == 1
    assert "退出码 1" in done.error
    assert any(e.type == "error" for e in manager.log(job.id).since(0))


async def test_a_job_that_did_not_get_through_still_records_what_it_left(tmp_path: Path) -> None:
    settings = make_settings(tmp_path)
    manager = make_manager(settings)
    # A run that died at iteration five of five thousand may well have saved checkpoints first.
    failed = await manager.submit(manager.executor_for("dry"), {"lines": 10, "script": "fail"})
    done = await wait_done(manager, failed.id)
    assert done.status == JobStatus.failed and done.artifacts.get("simulated") is True
    stopped = await manager.submit(manager.executor_for("dry"), {"lines": 400, "script": "slow"})
    await asyncio.sleep(0.3)
    cancelled = await manager.cancel(stopped.id)
    assert cancelled.status == JobStatus.cancelled and cancelled.artifacts.get("simulated") is True


def manager_with(settings, executor: DryRunExecutor) -> JobManager:
    caps = make_capability_service(settings)
    manager = JobManager(settings, caps.registry, caps)
    manager.register(executor)
    return manager


async def test_a_fault_in_recording_what_it_left_does_not_hide_why_the_job_ended(tmp_path: Path) -> None:
    class Burning(DryRunExecutor):
        async def finalize(self, job_dir, config, state, succeeded) -> dict:
            raise RuntimeError("disk on fire")

    settings = make_settings(tmp_path)
    manager = manager_with(settings, Burning(settings, None))
    job = await manager.submit(manager.executor_for("dry"), {"lines": 10, "script": "fail"})
    done = await wait_done(manager, job.id)
    assert done.status == JobStatus.failed and "退出码 1" in done.error
    assert any("disk on fire" in warning for warning in done.warnings)


async def test_the_stage_is_read_once_more_after_its_process_ends(tmp_path: Path) -> None:
    """Records that arrive without a line of output (TensorBoard's) are polled every two seconds
    while the process lives: a stage that ends in between would lose its last ones."""
    settings = make_settings(tmp_path)

    class Counting(DryRunExecutor):
        polls = 0

        async def poll(self, job_dir, state, stage_name: str = ""):
            self.polls += 1
            return (
                {
                    "type": "metric",
                    "data": {"step": self.polls, "name": "poll/asked", "value": 1.0, "source": "poll"},
                },
            )

    counting = Counting(settings, None)
    manager = manager_with(settings, counting)
    # Over in well under two seconds: the poller's first round never comes.
    job = await manager.submit(counting, {"lines": 1})
    done = await wait_done(manager, job.id)
    assert done.status == JobStatus.completed
    asked = [p for p in read_jsonl(manager.job_dir(done) / "metrics.jsonl") if p["name"] == "poll/asked"]
    assert len(asked) == counting.polls >= 1 and asked[-1]["step"] == counting.polls


async def test_a_reader_that_fails_after_the_stage_ended_does_not_fail_the_stage(tmp_path: Path) -> None:
    class Torn(DryRunExecutor):
        async def poll(self, job_dir, state, stage_name: str = ""):
            raise RuntimeError("torn record")

    settings = make_settings(tmp_path)
    manager = manager_with(settings, Torn(settings, None))
    job = await manager.submit(manager.executor_for("dry"), {"lines": 1})
    done = await wait_done(manager, job.id)
    assert done.status == JobStatus.completed and done.error is None
    errors = [e.data for e in manager.log(job.id).since(0) if e.type == "error"]
    assert len(errors) == 1 and errors[0]["detail"] == "poll" and "torn record" in errors[0]["traceback"]


async def test_cancel_stops_the_running_process_quickly(tmp_path: Path) -> None:
    settings = make_settings(tmp_path)
    manager = make_manager(settings)
    job = await manager.submit(manager.executor_for("dry"), {"lines": 400, "script": "slow"})
    await asyncio.sleep(0.3)
    assert manager.get(job.id).status == JobStatus.running
    started = time.monotonic()
    cancelled = await manager.cancel(job.id)
    assert cancelled.status == JobStatus.cancelled and time.monotonic() - started < 5
    with pytest.raises(JobError) as exc:
        await manager.cancel(job.id)
    assert exc.value.status_code == 409


async def test_gpu_jobs_queue_behind_each_other(tmp_path: Path) -> None:
    settings = make_settings(tmp_path, training={"max_concurrent_gpu_jobs": 1})
    caps = make_capability_service(settings)
    manager = JobManager(settings, caps.registry, caps)
    gpu_dry = GpuDryRun(settings, caps.registry)
    first = await manager.submit(gpu_dry, {"lines": 40, "script": "slow", "gpu": True})
    second = await manager.submit(gpu_dry, {"lines": 1, "gpu": True})
    await asyncio.sleep(0.3)
    assert manager.get(first.id).status == JobStatus.running
    assert manager.get(second.id).status == JobStatus.queued, "the GPU slot is held by the first job"
    assert (await wait_done(manager, second.id)).status == JobStatus.completed
    assert (await wait_done(manager, first.id)).status == JobStatus.completed


async def test_capability_gate_blocks_submission_with_reason_and_fix(tmp_path: Path) -> None:
    settings = make_settings(tmp_path)
    manager = make_manager(settings, vla=False)
    with pytest.raises(JobError) as exc:
        await manager.submit(manager.executor_for("vla"), {"dataset_repo_id": "lerobot/pusht"})
    assert exc.value.status_code == 403 and exc.value.code == "training_disabled"
    assert (
        exc.value.body()["reason"] == "模仿学习：不可用；强化学习：不可用"
        or "lerobot" in exc.value.body()["reason"]
    )
    # `force` is how a dry run of the same pipeline is launched regardless of the gate.
    assert manager.list() == []


async def test_invalid_config_is_a_422_with_readable_fields(tmp_path: Path) -> None:
    manager = make_manager(make_settings(tmp_path))
    with pytest.raises(JobError) as exc:
        await manager.submit(manager.executor_for("vla"), {"steps": 0})
    assert exc.value.status_code == 422
    assert "steps" in exc.value.reason and "dataset_repo_id" in exc.value.reason
    with pytest.raises(JobError) as exc:
        await manager.submit(manager.executor_for("nope"), {})
    assert exc.value.status_code == 422


async def test_plan_failure_is_reported_not_raised(tmp_path: Path) -> None:
    settings = make_settings(tmp_path)
    manager = make_manager(settings)

    class NoStages(DryRunExecutor):
        async def plan(self, job_id, config, job_dir):  # type: ignore[override]
            from robooh_lab.jobs.executor import PlanError

            raise PlanError("没有可用的 GPU")

    manager.register(NoStages(settings, manager.registry))
    job = await manager.submit(NoStages(settings, manager.registry), {})
    done = await wait_done(manager, job.id)
    assert done.status == JobStatus.failed and done.error == "没有可用的 GPU"


async def test_restart_marks_active_jobs_interrupted(tmp_path: Path) -> None:
    settings = make_settings(tmp_path)
    manager = make_manager(settings)
    job = await manager.submit(manager.executor_for("dry"), {"lines": 3})
    await wait_done(manager, job.id)
    stale = Job(
        id="job_stale",
        kind=JobKind.rl_train,
        paradigm="rl",
        title="t",
        created_at="now",
        status=JobStatus.running,
        config={"task": "T"},
    )
    write_json(manager.jobs_dir / "job_stale" / "job.json", stale.model_dump())
    queued = stale.model_copy(update={"id": "job_queued", "status": JobStatus.queued})
    write_json(manager.jobs_dir / "job_queued" / "job.json", queued.model_dump())

    reopened = make_manager(make_settings(tmp_path))
    recovered = await reopened.load()
    assert {j.id for j in recovered} == {"job_stale", "job_queued"}
    assert (
        reopened.get("job_stale").status == JobStatus.interrupted
        and "重启" in reopened.get("job_stale").error
    )
    assert reopened.get(job.id).status == JobStatus.completed, "finished jobs keep their status"


async def test_delete_rules(tmp_path: Path) -> None:
    settings = make_settings(tmp_path)
    manager = make_manager(settings)
    running = await manager.submit(manager.executor_for("dry"), {"lines": 200, "script": "slow"})
    with pytest.raises(JobError) as exc:
        await manager.delete(running.id)
    assert exc.value.status_code == 409
    await manager.cancel(running.id)
    directory = manager.job_dir(running)
    assert directory.is_dir()
    await manager.delete(running.id, purge=True)
    assert not directory.exists() and manager.find(running.id) is None
    with pytest.raises(JobError) as exc:
        manager.get(running.id)
    assert exc.value.status_code == 404


async def test_media_listing_stays_inside_the_job_directory(tmp_path: Path) -> None:
    settings = make_settings(tmp_path)
    manager = make_manager(settings)
    job = await manager.submit(manager.executor_for("dry"), {"lines": 1})
    await wait_done(manager, job.id)
    (manager.job_dir(job) / "videos").mkdir()
    (manager.job_dir(job) / "videos" / "rollout.mp4").write_bytes(b"v")
    assert [m["name"] for m in manager.media(job.id)] == ["videos/rollout.mp4"]
    assert manager.media_path(job.id, "videos/rollout.mp4").name == "rollout.mp4"
    with pytest.raises(JobError) as exc:
        manager.media_path(job.id, "../../robooh.toml")
    assert exc.value.status_code == 404


def test_status_payload_and_cursor_helpers(tmp_path: Path) -> None:
    job = Job(id="j", kind=JobKind.dry_run, paradigm="dry", title="t", created_at="now")
    from conftest import make_capability_service

    caps = make_capability_service(make_settings(tmp_path))
    manager = JobManager(make_settings(tmp_path), caps.registry, caps)
    payload = manager.status_payload(job)
    assert payload["status"] == "queued" and payload["phase"] == "pending"
    assert parse_last_event_id("5", None) == 5
    assert "event: status" in sse_frame(EventLog().publish("status", payload))
    assert status("x").available
