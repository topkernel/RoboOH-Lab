"""Reinforcement learning on the processor: mjrl-lab's executor, the dispatcher that picks a
backend, and a job from submission to what it leaves behind, through the real manager."""

from __future__ import annotations

import asyncio
import os
import shutil
import sys
import time
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import pytest
from pydantic import ValidationError

from conftest import caps_for, make_capability_service, make_settings, status
from robooh_lab.jobs.executor import Executor, PlanError, Stage
from robooh_lab.jobs.manager import JobError, JobManager
from robooh_lab.jobs.mjlab import MjlabParseState
from robooh_lab.jobs.mjrl import MJLAB_ONLY, MjrlTrainExecutor
from robooh_lab.jobs.models import (
    JobKind,
    JobPhase,
    JobStatus,
    RlTrainConfig,
)
from robooh_lab.jobs.rl import RlTrainExecutor
from robooh_lab.platform import RL_CPU_MAX_ITERATIONS, RL_CPU_NUM_ENVS
from robooh_lab.platform.probes import ToolchainStatus
from robooh_lab.settings import ToolchainSettings
from robooh_lab.store import read_jsonl
from robooh_lab.toolchains import Location, ToolchainRegistry
from test_tfrecord import event_bytes, write

TESTS = Path(__file__).resolve().parent
STAMP = "2026-12-14_21-13-20"
#: As the `jumper` checkout commits it: a task, an asset, 4096 environments.
DOTENV = "MJRL_TASK=jumper.flat\nMJRL_MODEL=from-dotenv\nMJRL_SCENE=studio\nMJRL_NUM_ENVS=4096\n"
JUMPER = ToolchainSettings(kind="conda", name="jumper", project=Path("/somewhere/jumper"))


class FakeMjrl:
    """Stands in for the `mjrl` toolchain: a conda environment with a python, and a checkout.
    Its python is the test's own, so the stand-in script runs for real."""

    name = "mjrl"
    configured = True

    def __init__(self, repo: Path | None, *, pause: float = 0) -> None:
        self.settings = ToolchainSettings(kind="conda", name="jumper", project=repo)
        self.pause = pause

    async def locate(self) -> Location:
        return Location(ok=True, root=Path("/envs/jumper"))

    def python(self) -> str:
        return sys.executable

    def command(self, argv: list[str]) -> list[str]:
        return [sys.executable, *argv[1:]]

    async def env(self) -> dict[str, str]:
        # test_tfrecord on the path, as a package of the environment would be. The backend is put
        # on it by its absolute path: the run's working directory is not the one the tests run in,
        # where "src" on the path would have been enough.
        path = os.pathsep.join(
            filter(None, (str(TESTS), str(TESTS.parent / "src"), os.environ.get("PYTHONPATH")))
        )
        return {**os.environ, "PYTHONPATH": path, "STAND_IN_PAUSE": str(self.pause)}

    def invalidate(self) -> None:
        pass


def checkout(tmp_path: Path, *, dotenv: str | None = None) -> Path:
    """A stand-in checkout: `scripts/train.py` is the stand-in script; `.env` what the test says."""
    repo = tmp_path / "jumper"
    (repo / "scripts").mkdir(parents=True)
    shutil.copy(TESTS / "mjrl_train_stand_in.py", repo / "scripts" / "train.py")
    if dotenv is not None:
        (repo / ".env").write_text(dotenv, encoding="utf-8")
    return repo


def make_mjrl(tmp_path: Path, *, repo: Path | None = None) -> MjrlTrainExecutor:
    registry = ToolchainRegistry({})
    registry.items["mjrl"] = FakeMjrl(repo)  # type: ignore[assignment]
    return MjrlTrainExecutor(make_settings(tmp_path), registry)


def make_dispatcher(tmp_path: Path, **toolchains: ToolchainSettings) -> RlTrainExecutor:
    settings = make_settings(tmp_path, toolchains=toolchains)
    return RlTrainExecutor(
        settings,
        ToolchainRegistry(settings.toolchains),
        gpu=Recording(settings, None, JobKind.vla_train),
        cpu=Recording(settings, None, JobKind.dry_run),
    )


def make_manager(
    tmp_path: Path, repo: Path, *, pause: float = 0, tasks: tuple[str, ...] = ("jumper.tripod",)
) -> JobManager:
    """The real manager, the real dispatcher and executor, a stand-in for everything they run."""
    settings = make_settings(tmp_path)
    caps = make_capability_service(settings, mjlab=False, mjrl=True, mjrl_tasks=list(tasks))
    caps.registry.items["mjrl"] = FakeMjrl(repo, pause=pause)  # type: ignore[assignment]
    manager = JobManager(settings, caps.registry, caps)
    manager.register(RlTrainExecutor(settings, caps.registry))
    return manager


async def wait_done(manager: JobManager, job_id: str, timeout: float = 30) -> Any:
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        job = manager.get(job_id)
        if job.is_terminal:
            return job
        await asyncio.sleep(0.02)
    raise AssertionError(f"job {job_id} did not finish: {manager.get(job_id).status}")


async def until(condition: Any, timeout: float = 30) -> None:
    deadline = time.monotonic() + timeout
    while not condition():
        assert time.monotonic() < deadline, "the stand-in never got that far"
        await asyncio.sleep(0.02)


# -- the command line -------------------------------------------------------------------------


async def test_the_run_is_native_mujoco_on_the_processor_from_the_job_directory(tmp_path: Path) -> None:
    repo = checkout(tmp_path)
    cfg = RlTrainConfig(task="jumper.tripod", backend="cpu", num_envs=64, max_iterations=12)
    job_dir = tmp_path / "jobs" / "job_1"
    stage = (await make_mjrl(tmp_path, repo=repo).plan("job_1", cfg.model_dump(), job_dir))[0]
    assert stage.name == "train" and stage.phase is JobPhase.training
    assert stage.label == "mjrl-lab train (CPU)"
    # The script's own spellings, `--num_envs` and `--max-iterations`: mjlab's are dotted.
    assert stage.argv == [
        sys.executable,
        str(repo / "scripts" / "train.py"),
        "--task",
        "jumper.tripod",
        "--backend",
        "native",
        "--device",
        "cpu",
        "--num_envs",
        "64",
        "--max-iterations",
        "12",
        "--headless",
        "--no-tensorboard",
    ]
    # The script logs under its working directory: the job's, so nothing lands in the checkout.
    assert stage.cwd == job_dir
    # In mjrl-lab's environment, not the kind's default; and the checkout's `.env` — which
    # names an asset for every task, and may name a scene — does not decide what is trained:
    # empty counts as unset to that reader.
    assert stage.toolchain == "mjrl"
    assert stage.env == {"PYTHONUNBUFFERED": "1", "MJRL_MODEL": "", "MJRL_SCENE": ""}


async def test_without_a_checkout_there_is_no_run(tmp_path: Path) -> None:
    executor = make_mjrl(tmp_path)  # the toolchain is configured; it points at no checkout
    with pytest.raises(PlanError, match="仓库"):
        await executor.plan("j", RlTrainConfig(task="t", backend="cpu").model_dump(), tmp_path)
    assert executor.title({"task": "jumper.tripod"}) == "强化学习 · jumper.tripod（CPU）"
    assert executor.uses_gpu({}) is False


async def test_a_switch_the_platform_settles_stops_the_run_before_it_starts(tmp_path: Path) -> None:
    # Every extra switch is one string, its value attached with "=" — the config's own rule.
    cfg = RlTrainConfig(task="t", backend="cpu", extra_args=["--cpu_threads=4", "--resume"])
    with pytest.raises(PlanError, match="--resume 由平台决定"):
        await make_mjrl(tmp_path, repo=checkout(tmp_path)).plan("j", cfg.model_dump(), tmp_path)


# -- the config of a job on the processor ------------------------------------------------------


def test_a_job_on_the_processor_is_made_the_processors_own(tmp_path: Path) -> None:
    cpu = make_dispatcher(tmp_path, mjrl=JUMPER)
    settled = cpu.validate({"task": "jumper.tripod"})
    assert settled == {
        "task": "jumper.tripod",
        "backend": "cpu",
        "num_envs": RL_CPU_NUM_ENVS,
        "max_iterations": RL_CPU_MAX_ITERATIONS,
        "extra_args": [],
    }
    # Its numbers only where none were given.
    kept = cpu.validate({"task": "jumper.tripod", "num_envs": 32})
    assert (kept["num_envs"], kept["max_iterations"]) == (32, RL_CPU_MAX_ITERATIONS)
    # Nothing of what only mjlab's script has is in it …
    assert not set(MJLAB_ONLY) & set(settled)
    # … and asking for any of it by name is refused, each with its reason, as a bad field is.
    with pytest.raises(ValidationError) as refused:
        cpu.validate({"task": "t", "warmup": False, "logger": "wandb_offline", "video": True})
    assert {item["loc"] for item in refused.value.errors()} == {
        ("warmup",),
        ("logger",),
        ("video",),
    }
    message = str(refused.value)
    assert "mjrl-lab 的 CPU 后端不需要" in message and "只写 TensorBoard" in message
    with pytest.raises(ValidationError, match="--num_envs 由平台决定"):
        cpu.validate({"task": "t", "extra_args": ["--num_envs=8"]})


def test_auto_is_settled_by_what_the_machine_can_train_with(tmp_path: Path) -> None:
    nowhere = make_dispatcher(tmp_path)
    # Nothing is configured: left as it is, for the plan to say so.
    assert nowhere.validate({"task": "t"})["backend"] == "auto"
    cpu = make_dispatcher(tmp_path, mjrl=JUMPER)
    assert cpu.validate({"task": "jumper.tripod"})["backend"] == "cpu"
    # The GPU asked for on a machine that has only the processor: the GPU's numbers and settings,
    # and a plan that says why mjlab is not there.
    asked = cpu.validate({"task": "t", "backend": "gpu"})
    assert asked["backend"] == "gpu" and asked["num_envs"] == 4096 and "warmup" in asked
    both = make_dispatcher(tmp_path, mjrl=JUMPER, mjlab=ToolchainSettings(kind="uv", project=Path("/m")))
    assert both.validate({"task": "t"})["backend"] == "gpu"
    assert both.uses_gpu({"backend": "gpu"}) and not both.uses_gpu({"backend": "cpu"})
    assert cpu.title({"task": "jumper.tripod", "backend": "cpu"}) == "强化学习 · jumper.tripod（CPU）"


def test_the_last_probe_decides_for_a_machine_whose_gpu_cannot_train(tmp_path: Path) -> None:
    """mjlab is configured, but on an AMD card its warp runs on the processor: the processor's
    backend is the one that can train, and `auto` finds it once something has looked."""

    def probed(mjrl_ready: bool) -> Any:
        return caps_for(
            toolchains={
                "mjlab": ToolchainStatus(
                    name="mjlab",
                    available=True,
                    details={"gpu_ready": False},
                    reason="mjlab 可导入，但 warp 只能用 CPU",
                ),
                "mjrl": status("mjrl", mjrl_ready, cpu_ready=mjrl_ready, tasks=["jumper.tripod"]),
            }
        )

    both = make_dispatcher(tmp_path, mjrl=JUMPER, mjlab=ToolchainSettings(kind="uv", project=Path("/m")))
    assert both.validate({"task": "jumper.tripod"})["backend"] == "gpu"  # nothing has looked yet
    both.capabilities = SimpleNamespace(peek=lambda: probed(True))
    settled = both.validate({"task": "jumper.tripod"})
    assert (settled["backend"], settled["num_envs"]) == ("cpu", RL_CPU_NUM_ENVS)
    # Nothing can train: back to what is configured, and the plan says why that one cannot.
    both.capabilities = SimpleNamespace(peek=lambda: probed(False))
    assert both.validate({"task": "jumper.tripod"})["backend"] == "gpu"


def test_a_task_the_checkout_does_not_have_is_refused_as_it_is_submitted(tmp_path: Path) -> None:
    cpu = make_dispatcher(tmp_path, mjrl=JUMPER)
    assert cpu.validate({"task": "whatever"})["task"] == "whatever"  # nothing has looked yet
    cpu.capabilities = SimpleNamespace(
        peek=lambda: caps_for(
            toolchains={"mjrl": status("mjrl", True, cpu_ready=True, tasks=["jumper.tripod", "jumper.flat"])}
        )
    )
    with pytest.raises(ValidationError, match=r"jumper\.nope.*jumper\.tripod, jumper\.flat"):
        cpu.validate({"task": "jumper.nope"})
    assert cpu.validate({"task": "jumper.flat"})["task"] == "jumper.flat"


# -- reading the run ---------------------------------------------------------------------------


def test_it_passes_on_what_the_run_says_it_trains_and_where(tmp_path: Path) -> None:
    state = MjlabParseState()
    events: list[dict[str, Any]] = []
    for line in (
        "[mjrl] task=jumper.tripod model=/repo/assets/jumper/jumper.xml",
        f"[mjrl] log directory logs/jumper/jumper.tripod/{STAMP}",
        "[mjrl] warning: num_envs=8 differs from this backend's default of 64. Re-tune.",
    ):
        events += list(make_mjrl(tmp_path).parse_line(state, "stdout", line, "train"))
    assert state.run_dir == Path("logs/jumper/jumper.tripod") / STAMP
    assert [event["data"] for event in events] == [
        {"detail": "training", "task": "jumper.tripod", "asset": "/repo/assets/jumper/jumper.xml"},
        {"detail": "run_dir", "run_dir": f"logs/jumper/jumper.tripod/{STAMP}"},
        # The script's own note on the run, kept as a warning of the job.
        {"detail": "script", "reason": "num_envs=8 differs from this backend's default of 64. Re-tune."},
    ]


async def test_metrics_are_read_from_the_run_directory_the_script_named(tmp_path: Path) -> None:
    job_dir = tmp_path / "jobs" / "job_1"
    run_dir = job_dir / "logs" / "jumper" / "jumper.tripod" / STAMP
    # Printed relative to where it ran.
    state = MjlabParseState(run_dir=Path("logs/jumper/jumper.tripod") / STAMP)
    write(run_dir / "events.out.tfevents.1", event_bytes(7, 1.0, [("Episode_Reward/upright", 0.4)]))
    events = list(await make_mjrl(tmp_path).poll(job_dir, state, "train"))
    assert state.run_dir == run_dir.resolve()
    assert len(events) == 1 and events[0]["type"] == "metrics"
    (point,) = events[0]["data"]["points"]
    assert point == {
        "step": 7,
        "name": "episode_reward/upright",
        "value": pytest.approx(0.4, rel=1e-6),  # a float32, as TensorBoard stores it
        "timestamp": 1.0,
        "source": "tensorboard",
    }


async def test_finalize_finds_the_run_even_if_it_never_said_where(tmp_path: Path) -> None:
    job_dir = tmp_path / "jobs" / "job_1"
    stamp = "2026-12-14_21-31-59"
    run_dir = job_dir / "logs" / "jumper" / "jumper.tripod" / stamp
    run_dir.mkdir(parents=True)
    (run_dir / "model_50.pt").write_bytes(b"pt")
    (run_dir / f"{stamp}.onnx").write_bytes(b"onnx")
    found = await make_mjrl(tmp_path).finalize(job_dir, {}, MjlabParseState(), False)
    assert found["run_dir"] == str(run_dir) and found["backend"] == "cpu"
    assert found["checkpoints"][0]["onnx"] == str(run_dir / f"{stamp}.onnx")
    nothing = await make_mjrl(tmp_path).finalize(tmp_path / "elsewhere", {}, MjlabParseState(), False)
    assert nothing == {"run_dir": None, "checkpoints": [], "onnx": [], "videos": [], "backend": "cpu"}


# -- which backend -----------------------------------------------------------------------------


class Recording(Executor):
    """A backend that only remembers what it was asked."""

    def __init__(self, settings: Any, registry: Any, kind: JobKind) -> None:
        super().__init__(settings, registry)
        self.kind = kind  # any but the dispatcher's: it is a stand-in
        self.calls: list[str] = []

    @property
    def model(self) -> type[RlTrainConfig]:
        return RlTrainConfig

    async def plan(self, job_id: str, config: dict[str, Any], job_dir: Path) -> list[Stage]:
        self.calls.append(f"plan:{job_id}")
        return [Stage(name="train", phase=JobPhase.training, argv=[self.kind.value], label="")]

    def create_state(self, config: dict[str, Any]) -> str:
        return self.kind.value

    def parse_line(self, state: Any, stream: str, line: str, stage_name: str = "") -> Any:
        self.calls.append(f"line:{stage_name}:{state}")
        return ({"type": "log", "data": {"text": line, "by": self.kind.value}},)

    async def poll(self, job_dir: Path, state: Any, stage_name: str = "") -> Any:
        self.calls.append(f"poll:{stage_name}:{state}")
        return ()

    async def finalize(
        self, job_dir: Path, config: dict[str, Any], state: Any, succeeded: bool
    ) -> dict[str, Any]:
        self.calls.append(f"finalize:{state}")
        return {"backend": self.kind.value}


async def test_each_stage_belongs_to_one_backend_and_its_output_goes_back_to_it(tmp_path: Path) -> None:
    dispatcher = make_dispatcher(tmp_path, mjrl=JUMPER)
    gpu, on_cpu = dispatcher.backends["gpu"], dispatcher.backends["cpu"]
    config = dispatcher.validate({"task": "jumper.tripod", "num_envs": 32})
    state = dispatcher.create_state(config)
    stages = await dispatcher.plan("job_1", config, tmp_path)
    assert [stage.name for stage in stages] == ["cpu:train"] and stages[0].argv == ["dry_run"]
    assert gpu.calls == [] and on_cpu.calls == ["plan:job_1"]
    # Reading is told whose the stage is by its name, before anything said which backend it is.
    events = dispatcher.parse_line(state, "stdout", "Mean reward: 1.0", "cpu:train")
    assert events[0]["data"] == {"text": "Mean reward: 1.0", "by": "dry_run"} and state.chosen == "cpu"
    await dispatcher.poll(tmp_path, state, "cpu:train")
    assert dispatcher.parse_line(state, "stdout", "x", "warmup") == ()  # neither backend's
    found = await dispatcher.finalize(tmp_path / "jobs" / "job_1", config, state, True)
    assert found == {"backend": "cpu"}
    assert [call for call in on_cpu.calls if not call.startswith("line")] == [
        "plan:job_1",
        "poll:train:dry_run",
        "finalize:dry_run",
    ]
    assert gpu.calls == []


async def test_a_job_whose_process_said_nothing_is_still_finalized_on_its_backend(tmp_path: Path) -> None:
    dispatcher = make_dispatcher(tmp_path, mjrl=JUMPER)
    config = dispatcher.validate({"task": "jumper.tripod"})
    state = dispatcher.create_state(config)
    await dispatcher.plan("job_2", config, tmp_path)
    assert await dispatcher.finalize(tmp_path / "jobs" / "job_2", config, state, False) == {"backend": "cpu"}
    # And once it is done, it is forgotten.
    assert await dispatcher.finalize(tmp_path / "jobs" / "job_2", config, state, False) == {}


async def test_nothing_configured_is_said_when_the_job_is_planned(tmp_path: Path) -> None:
    nowhere = make_dispatcher(tmp_path)
    with pytest.raises(PlanError, match="没有配置强化学习的训练环境"):
        await nowhere.plan("job_3", {"task": "t", "backend": "auto"}, tmp_path)


# -- through the real manager ------------------------------------------------------------------


async def test_a_job_on_the_processor_from_submission_to_what_it_leaves_behind(tmp_path: Path) -> None:
    repo = checkout(tmp_path, dotenv=DOTENV)
    manager = make_manager(tmp_path, repo)
    job = await manager.submit(manager.executor_for("rl"), {"task": "jumper.tripod", "max_iterations": 60})
    assert job.title == "强化学习 · jumper.tripod（CPU）" and job.uses_gpu is False
    # The config says what the job is, no more: the processor's numbers, none of mjlab's settings.
    assert job.config == {
        "task": "jumper.tripod",
        "backend": "cpu",
        "num_envs": 64,
        "max_iterations": 60,
        "extra_args": [],
    }
    done = await wait_done(manager, job.id)
    output = (manager.job_dir(done) / "stdout.log").read_text(encoding="utf-8")
    assert done.status == JobStatus.completed and done.error is None, output
    assert (done.exit_code, done.uses_gpu) == (0, False)

    # One stage, in mjrl-lab's environment, run from the job's directory.
    (stage,) = done.stages
    assert (stage["name"], stage["toolchain"], stage["label"]) == (
        "cpu:train",
        "mjrl",
        "mjrl-lab train (CPU)",
    )
    assert stage["cwd"] == str(manager.job_dir(done)) and stage["argv"][1:] == [
        str(repo / "scripts" / "train.py"),
        "--task",
        "jumper.tripod",
        "--backend",
        "native",
        "--device",
        "cpu",
        "--num_envs",
        "64",
        "--max-iterations",
        "60",
        "--headless",
        "--no-tensorboard",
    ]
    assert not (repo / "logs").exists(), "the checkout stays clean"

    # What it trained, as it said so: the task's own asset and world and 64 environments, whatever
    # the checkout's `.env` names, and no TensorBoard served.
    assert f"[mjrl] task=jumper.tripod model={repo}/assets/jumper/jumper.xml" in output
    assert "[mjrl] backend=native device=cpu num_envs=64" in output
    assert "scene=" not in output and "serving this run" not in output

    # The metrics: rsl_rl's lines as they came, and between them the event records that print
    # nothing — the last of them only because the stage is read once more after it ends.
    points = read_jsonl(manager.job_dir(done) / "metrics.jsonl")
    assert {point["name"] for point in points} == {
        "train/mean_reward",
        "episode_reward/track_linear_velocity",
    }
    assert [point["step"] for point in points if point["source"] == "tensorboard"] == list(range(60))
    assert done.metrics["count"] == 120 and done.metrics["last_step"] == 59
    assert done.progress == pytest.approx(59 / 60)
    # What it said it trains went out as a status of its own, as the run's directory did before it
    # (each with the job's status beside it, as every status carries).
    events = manager.log(job.id).since(0)
    statuses = [event.data for event in events if event.type == "status"]
    details = {data["detail"]: data for data in statuses if "detail" in data}
    training = details["training"]
    assert (training["task"], training["asset"]) == (
        "jumper.tripod",
        f"{repo}/assets/jumper/jumper.xml",
    )
    assert details["run_dir"]["run_dir"] == f"logs/jumper/jumper.tripod/{STAMP}"
    # The run was asked for the processor's usual 64 environments, so the script had no note.
    assert done.warnings == [] and [e.data for e in events if e.type == "warning"] == []

    # What it left: a checkpoint at the first iteration, every fifty, and at the last; the one
    # export holds the last policy saved, so it is the last checkpoint's and no other's.
    run_dir = manager.job_dir(done) / "logs" / "jumper" / "jumper.tripod" / STAMP
    export = str(run_dir / f"{STAMP}.onnx")
    assert done.artifacts["backend"] == "cpu" and done.artifacts["run_dir"] == str(run_dir)
    assert [(c["step"], c["onnx"]) for c in done.artifacts["checkpoints"]] == [
        (0, None),
        (50, None),
        (59, export),
    ]
    assert done.artifacts["videos"] == []


async def test_what_the_script_notes_about_the_run_stays_with_the_job(tmp_path: Path) -> None:
    manager = make_manager(tmp_path, checkout(tmp_path))
    job = await manager.submit(manager.executor_for("rl"), {"task": "jumper.tripod", "num_envs": 8})
    done = await wait_done(manager, job.id)
    # Asked for eight environments where the backend's hyper-parameters were tuned for 64: the
    # script says so at the top of its output, and the job keeps it — once, however often it ran.
    (said,) = done.warnings
    assert said.startswith("num_envs=8 differs from this backend's default of 64.")
    assert "hyper-parameters need re-tuning" in said
    events = manager.log(job.id).since(0)
    assert [(e.type, e.data["detail"]) for e in events if e.type == "warning"] == [("warning", "script")]


async def test_a_job_stopped_halfway_keeps_the_checkpoints_it_saved(tmp_path: Path) -> None:
    manager = make_manager(tmp_path, checkout(tmp_path), pause=0.02)
    job = await manager.submit(manager.executor_for("rl"), {"task": "jumper.tripod", "max_iterations": 5000})
    run_dir = manager.job_dir(job) / "logs" / "jumper" / "jumper.tripod" / STAMP
    await until(lambda: (run_dir / "model_100.pt").exists())
    stopped = await manager.cancel(job.id)
    assert stopped.status == JobStatus.cancelled and stopped.error == "已取消"
    # Every checkpoint it had saved is kept. The one export belongs to the newest checkpoint
    # saved before it was written: the last one — unless the stop landed between a save and its
    # export, and then the one before it. A machine that is busy for a moment may also let the run
    # save once more before the stop lands.
    steps = [c["step"] for c in stopped.artifacts["checkpoints"]]
    assert steps[:3] == [0, 50, 100] and len(steps) < 20, steps
    export = str(run_dir / f"{STAMP}.onnx")
    owners = [c["step"] for c in stopped.artifacts["checkpoints"] if c["onnx"] == export]
    assert owners == steps[-1:] or owners == steps[-2:-1], (owners, steps)
    assert stopped.metrics["last_step"] >= 100


async def test_a_run_that_dies_says_where_it_got_to(tmp_path: Path) -> None:
    manager = make_manager(tmp_path, checkout(tmp_path), tasks=("jumper.tripod", "jumper.flat"))
    job = await manager.submit(manager.executor_for("rl"), {"task": "jumper.flat"})
    done = await wait_done(manager, job.id)
    output = (manager.job_dir(done) / "stdout.log").read_text(encoding="utf-8")
    assert done.status == JobStatus.failed and done.exit_code == 2
    assert done.error == "阶段“mjrl-lab train (CPU)”以退出码 2 结束"
    assert "no task is registered as 'jumper.flat'" in output
    # It had said where it logs, and saved a first checkpoint, before it died.
    run_dir = manager.job_dir(done) / "logs" / "jumper" / "jumper.flat" / STAMP
    assert done.artifacts["run_dir"] == str(run_dir)
    assert [c["step"] for c in done.artifacts["checkpoints"]] == [0]


async def test_what_cannot_be_had_is_refused_as_the_job_is_submitted(tmp_path: Path) -> None:
    manager = make_manager(tmp_path, checkout(tmp_path))
    # With the checkout's task table as the front-end would have fetched it before offering a form.
    await manager.capabilities.get()
    rl = manager.executor_for("rl")
    with pytest.raises(JobError) as unknown:
        await manager.submit(rl, {"task": "jumper.nope"})
    assert unknown.value.code == "invalid_config"
    assert "jumper.nope" in unknown.value.reason and "jumper.tripod" in unknown.value.reason
    with pytest.raises(JobError) as reserved:
        await manager.submit(rl, {"task": "jumper.tripod", "extra_args": ["--backend=warp"]})
    assert reserved.value.code == "invalid_config" and "--backend 由平台决定" in reserved.value.reason
    assert manager.list() == []
