"""Checkpoints across jobs: found where their tools left them, and what may be done with each."""

from __future__ import annotations

import time
from pathlib import Path

import pytest

from conftest import make_capability_service, make_settings
from robooh_lab.checkpoints import CheckpointService, checkpoint_id, parse_checkpoint_id
from robooh_lab.jobs.manager import JobError, JobManager
from robooh_lab.jobs.models import Job, JobKind, JobStatus, SimBuildConfig
from robooh_lab.platform.capabilities import VLA_BROWSER_REPLAY_BLOCKERS
from robooh_lab.settings import REPO_ROOT, ToolchainSettings
from robooh_lab.sim.mjswan_build import SimBuildExecutor
from robooh_lab.sim.service import SimService


def touch(path: Path, size: int = 16) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(b"x" * size)
    return path


async def record(
    settings, manager: JobManager, job_id: str, kind: JobKind, config: dict | None = None
) -> Job:
    """A job as it lies on disk after a finished run, reloaded the way a restart reloads it."""
    job = Job(
        id=job_id,
        kind=kind,
        paradigm=kind.value.split("_")[0],
        title=f"{kind.value} {job_id}",
        status=JobStatus.completed,
        config=config or {},
        created_at=time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    )
    path = settings.data_dir / "jobs" / job_id / "job.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(job.model_dump_json(), encoding="utf-8")
    await manager.load()
    return manager.get(job_id)


async def test_vla_checkpoints_follow_lerobot_s_layout(tmp_path: Path) -> None:
    settings = make_settings(tmp_path)
    caps = make_capability_service(settings)
    manager = JobManager(settings, caps.registry, caps)
    job = await record(settings, manager, "vla_a", JobKind.vla_train)
    output = manager.job_dir(job) / "output" / "checkpoints"
    touch(output / "001000" / "pretrained_model" / "model.safetensors", 1000)
    touch(output / "001000" / "training_state" / "training_step.json").write_text('{"step": 1000}')
    touch(output / "005000" / "pretrained_model" / "model.safetensors", 5000)
    touch(output / "002000")  # a directory still being written: no weights yet
    touch(output / "latest")  # LeRobot's symlink-like folder name is not a step

    checkpoints = await CheckpointService(manager, caps).list()
    assert [(c.id, c.step, c.size_bytes) for c in checkpoints] == [
        ("vla_a-1000", 1000, 1000),
        ("vla_a-5000", 5000, 5000),
    ]
    first = checkpoints[0]
    assert first.weights.endswith("model.safetensors") and first.paradigm == "vla"
    assert first.onnx is None and first.task is None
    # Stated in the response, not left for the page to find out: a VLA cannot be replayed in a browser.
    assert first.replay == {
        "supported": False,
        "reason": "VLA 检查点还不能在浏览器里闭环回放",
        "blockers": list(VLA_BROWSER_REPLAY_BLOCKERS),
    }


async def test_rl_checkpoints_need_their_onnx_and_a_ready_builder(tmp_path: Path) -> None:
    settings = make_settings(tmp_path)
    caps = make_capability_service(settings, mjswan=True)
    manager = JobManager(settings, caps.registry, caps)
    job = await record(settings, manager, "rl_a", JobKind.rl_train, {"task": "Unitree-Go2-Flat-v0"})
    run_dir = manager.job_dir(job) / "logs" / "rl_a" / "2026-12-14_10-00-00_rl_a"
    touch(run_dir / "model_50.pt", 50)
    touch(run_dir / "model_100.pt", 100)
    touch(run_dir / "model_100.onnx", 10)  # exported beside its checkpoint
    job.artifacts["run_dir"] = str(run_dir)
    service = CheckpointService(manager, caps)

    checkpoints = await service.list()
    assert [(c.id, c.step, c.onnx is not None) for c in checkpoints] == [
        ("rl_a-50", 50, False),
        ("rl_a-100", 100, True),
    ]
    assert checkpoints[1].task == "Unitree-Go2-Flat-v0"
    assert checkpoints[0].replay == {"supported": False, "reason": "该检查点旁没有找到导出的 ONNX 文件"}
    assert checkpoints[1].replay == {"supported": True, "reason": "可用"}

    # A build runs inside the environment that knows the task (mjswan is added to it from the
    # Lab's own directory), so mjlab alone is enough to build in.
    in_mjlab = make_capability_service(settings, rl=True, mjswan=False)
    assert (await in_mjlab.get()).sim_build_supported
    assert (await in_mjlab.get()).sim_build_reason == "可在 mjlab 环境里构建"

    # With no environment that knows a task there is nothing to build a replay bundle with, and
    # the checkpoint says so in the capability declaration's own words.
    without = make_capability_service(settings, rl=True, mjswan=False, mjlab=False)
    manager_without = JobManager(settings, without.registry, without)
    await record(settings, manager_without, "rl_a", JobKind.rl_train, {"task": "Unitree-Go2-Flat-v0"})
    manager_without.get("rl_a").artifacts["run_dir"] = str(run_dir)
    reason = (await without.get()).sim_build_reason
    assert reason
    assert (await CheckpointService(manager_without, without).list())[1].replay == {
        "supported": False,
        "reason": reason,
    }


async def test_the_run_directory_is_found_without_being_recorded(tmp_path: Path) -> None:
    """A job cut off by a restart never reached `finalize`, so it has no artifacts."""
    settings = make_settings(tmp_path)
    caps = make_capability_service(settings)
    manager = JobManager(settings, caps.registry, caps)
    job = await record(settings, manager, "rl_b", JobKind.rl_train)
    touch(manager.job_dir(job) / "logs" / "rl_b" / "2026-12-14_10-00-00_rl_b" / "model_10.pt")
    touch(manager.job_dir(job) / "logs" / "rl_b" / "2026-12-14_11-00-00_rl_b" / "model_20.pt")

    checkpoints = await CheckpointService(manager, caps).list()
    # The latest run directory is the one on disk, not the one sorted as text.
    assert [c.step for c in checkpoints] == [20]


async def test_a_processors_run_directory_is_found_the_same_way(tmp_path: Path) -> None:
    """mjrl-lab's script logs by model and task rather than by job: `logs/<model>/<task>/<stamp>/`."""
    settings = make_settings(tmp_path)
    caps = make_capability_service(settings)
    manager = JobManager(settings, caps.registry, caps)
    job = await record(settings, manager, "rl_c", JobKind.rl_train)
    logs = manager.job_dir(job) / "logs"
    touch(logs / "jumper" / "jumper.flat" / "2026-12-14_10-00-00" / "model_10.pt")
    touch(logs / "jumper" / "jumper.tripod" / "2026-12-14_11-00-00" / "model_20.pt")

    checkpoints = await CheckpointService(manager, caps).list()
    assert [(c.id, c.step) for c in checkpoints] == [("rl_c-20", 20)]


async def test_a_replay_is_built_where_its_checkpoint_was_trained(tmp_path: Path) -> None:
    """A task is known where it was defined, and mjrl-lab's only in its own environment."""
    checkout = Path("/somewhere/jumper")
    settings = make_settings(
        tmp_path, toolchains={"mjrl": ToolchainSettings(kind="conda", name="jumper", project=checkout)}
    )
    caps = make_capability_service(settings, mjrl=True)
    manager = JobManager(settings, caps.registry, caps)
    service = CheckpointService(manager, caps)
    build = SimBuildExecutor(settings, caps.registry, SimService(settings))
    build.checkpoints = service
    for job_id, task in (
        ("rl_cpu", "jumper.tripod"),
        ("rl_gpu", "Mjlab-Velocity-Flat-Unitree-G1"),
        ("rl_old", "Unitree-Go2-Flat-v0"),
    ):
        await record(settings, manager, job_id, JobKind.rl_train, {"task": task})
    for job_id, said in (("rl_cpu", {"backend": "cpu"}), ("rl_gpu", {"backend": "gpu"}), ("rl_old", {})):
        run_dir = manager.job_dir(manager.get(job_id)) / "logs" / "jumper" / "x" / "2026-12-14_21-13-20"
        touch(run_dir / "model_50.pt")
        touch(run_dir / "2026-12-14_21-13-20.onnx")
        manager.get(job_id).artifacts = {"run_dir": str(run_dir), **said}
    trained = Path(manager.get("rl_cpu").artifacts["run_dir"]) / "2026-12-14_21-13-20.onnx"

    request, toolchain = await build.resolve("b1", SimBuildConfig(checkpoint_id="rl_cpu-50"))
    assert toolchain == "mjrl" and request.repo == checkout
    assert request.task == "jumper.tripod" and request.policy == trained
    assert request.policy_name == "第 50 步" and request.policy_source["backend"] == "cpu"
    request, toolchain = await build.resolve("b2", SimBuildConfig(checkpoint_id="rl_gpu-50"))
    assert toolchain == "mjlab" and request.repo is None
    assert request.policy_source["backend"] == "gpu"
    # A job from before either said how it was trained: mjswan's own registry.
    assert (await build.resolve("b3", SimBuildConfig(checkpoint_id="rl_old-50")))[1] == "mjswan"
    # Said by hand, that wins.
    said = SimBuildConfig(checkpoint_id="rl_cpu-50", toolchain="mjswan")
    assert (await build.resolve("b4", said))[1] == "mjswan"


async def test_lookup_and_the_errors_it_gives(tmp_path: Path) -> None:
    settings = make_settings(tmp_path)
    caps = make_capability_service(settings)
    manager = JobManager(settings, caps.registry, caps)
    service = CheckpointService(manager, caps)

    assert checkpoint_id("job_x", 2500) == "job_x-2500"
    assert parse_checkpoint_id("job_x-2500") == ("job_x", 2500)
    with pytest.raises(JobError) as malformed:
        parse_checkpoint_id("job_x")
    assert malformed.value.status_code == 404 and malformed.value.code == "checkpoint_not_found"

    with pytest.raises(JobError) as no_job:
        await service.get("ghost-1000")
    assert no_job.value.code == "job_not_found"

    job = await record(settings, manager, "vla_b", JobKind.vla_train)
    touch(
        manager.job_dir(job) / "output" / "checkpoints" / "000500" / "pretrained_model" / "model.safetensors"
    )
    found = await service.get("vla_b-500")
    assert found.job_title == job.title
    with pytest.raises(JobError) as no_step:
        await service.get("vla_b-900")
        assert no_step.value.code == "checkpoint_not_found"


def test_settings_find_the_repository_and_its_assets(tmp_path: Path) -> None:
    settings = make_settings(tmp_path)
    assert (REPO_ROOT / "assets" / "scenes" / "cartpole" / "scene.xml").is_file()
    assert settings.assets_dir == (REPO_ROOT / "assets").resolve()
    assert settings.data_dir == (tmp_path / "data").resolve()
