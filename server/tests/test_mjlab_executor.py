"""The mjlab training executor: warm-up and training command lines, the run-directory scan."""

from __future__ import annotations

from pathlib import Path

import pytest
from pydantic import ValidationError

from robooh_lab.jobs.mjlab import (
    MjlabParseState,
    MjlabTrainExecutor,
    build_stage_argv,
    build_warmup_argv,
    scan_run,
    stage_env,
)
from robooh_lab.jobs.models import JobPhase, RlTrainConfig
from robooh_lab.settings import Settings
from robooh_lab.toolchains import ToolchainRegistry
from test_tfrecord import event_bytes, record, write


def flag(argv: list[str], prefix: str) -> str:
    return next(a for a in argv if a == prefix or a.startswith(prefix + "="))


def test_mjlab_command_pins_logs_into_the_job_directory(tmp_path: Path) -> None:
    cfg = RlTrainConfig(
        task="Mjlab-Velocity-Flat-Unitree-G1", num_envs=2048, max_iterations=10, save_interval=2
    )
    log_root = tmp_path / "logs"
    argv = build_stage_argv(["uv", "run"], cfg, job_id="job_x", log_root=log_root)
    assert argv[:4] == ["uv", "run", "train", "Mjlab-Velocity-Flat-Unitree-G1"]
    assert flag(argv, "--log-root") == f"--log-root={log_root}"
    assert flag(argv, "--agent.experiment-name") == "--agent.experiment-name=job_x"
    assert flag(argv, "--agent.run-name") == "--agent.run-name=job_x"
    assert flag(argv, "--env.scene.num-envs") == "--env.scene.num-envs=2048"
    assert flag(argv, "--agent.max-iterations") == "--agent.max-iterations=10"
    assert flag(argv, "--agent.save-interval") == "--agent.save-interval=2"
    assert flag(argv, "--agent.logger") == "--agent.logger=tensorboard"
    assert "--video" in argv and "--no-video" not in argv
    assert flag(argv, "--video-interval") == "--video-interval=2000"
    assert argv[argv.index("--gpu-ids") + 1] == "0"


def test_mjlab_warmup_is_one_iteration_on_one_env_without_video(tmp_path: Path) -> None:
    cfg = RlTrainConfig(task="T", warmup=True)
    argv = build_warmup_argv([], cfg, job_id="job_x", log_root=tmp_path / "logs")
    assert argv[:2] == ["train", "T"]
    assert flag(argv, "--env.scene.num-envs") == "--env.scene.num-envs=1"
    assert flag(argv, "--agent.max-iterations") == "--agent.max-iterations=1"
    assert "--no-video" in argv and "--video" not in argv
    assert flag(argv, "--agent.experiment-name") == "--agent.experiment-name=job_x_warmup"
    assert flag(argv, "--log-root") == f"--log-root={tmp_path / 'logs' / 'warmup'}"


def test_mjlab_logger_and_gpu_options() -> None:
    cfg = RlTrainConfig(task="T", logger="wandb_offline", gpu_ids="all", video=False)
    argv = build_stage_argv([], cfg, job_id="j", log_root=Path("/l"))
    assert flag(argv, "--agent.logger") == "--agent.logger=wandb"
    assert "--no-video" in argv
    assert argv[argv.index("--gpu-ids") + 1] == "all"
    assert stage_env(cfg)["WANDB_MODE"] == "offline"
    assert stage_env(RlTrainConfig(task="T", logger="tensorboard"))["WANDB_MODE"] == "disabled"


@pytest.mark.parametrize(
    "extra", [["--log-root=/tmp"], ["--agent.experiment-name=x"], ["--agent.upload-model", "True"], ["bogus"]]
)
def test_mjlab_rejects_reserved_switches(extra: list[str]) -> None:
    with pytest.raises(ValidationError, match="extra_args"):
        RlTrainConfig(task="T", extra_args=extra)


MJLAB = MjlabTrainExecutor(Settings(), ToolchainRegistry({}))


def test_mjlab_parser_finds_the_run_directory_and_iteration() -> None:
    state = MjlabParseState()
    events = list(
        MJLAB.parse_line(
            state,
            "stdout",
            "[INFO] Logging experiment in directory: /data/job/logs/job/2026-01-01_00-00-00_job",
            "train",
        )
    )
    assert state.run_dir == Path("/data/job/logs/job/2026-01-01_00-00-00_job")
    assert events[0]["data"]["run_dir"].endswith("_job")
    warm = MjlabParseState()
    MJLAB.parse_line(warm, "stdout", "[INFO] Logging experiment in directory: /w/run", "warmup")
    assert warm.run_dir is None and warm.warmup_run_dir == Path("/w/run")
    MJLAB.parse_line(state, "stdout", "Learning iteration 12/300", "train")
    reward = MJLAB.parse_line(state, "stdout", "Mean reward: 3.5", "train")
    assert state.iteration == 12 and reward[0]["data"] == {
        "step": 12,
        "name": "train/mean_reward",
        "value": 3.5,
        "source": "stdout",
    }
    assert MJLAB.parse_line(state, "stdout", "something else", "train") == []


async def test_mjlab_poll_reads_new_tensorboard_records(tmp_path: Path) -> None:
    run_dir = tmp_path / "run"
    state = MjlabParseState(run_dir=run_dir)
    write(run_dir / "events.out.tfevents.1", event_bytes(1, 1.0, [("Train/mean_reward", 1.5)]))
    first = await MJLAB.poll(tmp_path, state, "train")
    assert list(first)[0]["data"]["points"] == [
        {"step": 1, "name": "train/mean_reward", "value": 1.5, "timestamp": 1.0, "source": "tensorboard"}
    ]
    assert await MJLAB.poll(tmp_path, state, "train") == ()
    with open(run_dir / "events.out.tfevents.1", "ab") as handle:
        handle.write(record(event_bytes(2, 2.0, [("Loss/value", 0.1)])))
    second = list(await MJLAB.poll(tmp_path, state, "train"))
    assert second[0]["data"]["points"][0]["step"] == 2 and state.last_step == 2


def test_mjlab_run_scan_pairs_onnx_with_its_checkpoint(tmp_path: Path) -> None:
    (tmp_path / "model_50.pt").write_bytes(b"p")
    (tmp_path / "model_100.pt").write_bytes(b"p")
    (tmp_path / "policy_50.onnx").write_bytes(b"o")
    (tmp_path / "params").mkdir()
    (tmp_path / "videos" / "train").mkdir(parents=True)
    (tmp_path / "videos" / "train" / "v0.mp4").write_bytes(b"v")
    found = scan_run(tmp_path)
    assert [c["step"] for c in found["checkpoints"]] == [50, 100]
    assert found["checkpoints"][0]["onnx"] == str(tmp_path / "policy_50.onnx")
    assert found["checkpoints"][1]["onnx"] is None
    assert found["videos"] == ["videos/train/v0.mp4"]
    assert scan_run(tmp_path / "nope") == {"checkpoints": [], "onnx": [], "videos": []}


def test_job_progress_is_derived_from_the_configured_total() -> None:
    from robooh_lab.jobs.models import Job, JobKind

    job = Job(
        id="j", kind=JobKind.vla_train, paradigm="vla", title="t", created_at="now", config={"steps": 1000}
    )
    assert job.progress is None
    job.metrics = {"count": 5, "latest": {}, "last_step": 250}
    assert job.progress == 0.25
    assert JobPhase.warmup.value == "warmup"
