"""The LeRobot training executor: the exact command line, its guards, the checkpoint scan."""

from __future__ import annotations

from pathlib import Path

import pytest
from pydantic import ValidationError

from robooh_lab.jobs.lerobot import build_argv, hf_env, scan_checkpoints, wandb_args
from robooh_lab.jobs.models import VlaTrainConfig


def flag(argv: list[str], prefix: str) -> str:
    return next(a for a in argv if a == prefix or a.startswith(prefix + "="))


def test_lerobot_command_uses_the_switches_that_exist_in_0_4_4(tmp_path: Path) -> None:
    cfg = VlaTrainConfig(dataset_repo_id="lerobot/pusht", steps=123, batch_size=4)
    argv = build_argv([], cfg, job_id="job_abc", output_dir=tmp_path / "out")
    assert argv[0] == "lerobot-train"
    # The policy is loaded by path; `--policy.type` alone would train an expert from scratch.
    assert flag(argv, "--policy.path") == "--policy.path=lerobot/smolvla_base"
    assert flag(argv, "--policy.device") == "--policy.device=cuda"
    assert flag(argv, "--policy.freeze_vision_encoder") == "--policy.freeze_vision_encoder=true"
    assert flag(argv, "--policy.train_expert_only") == "--policy.train_expert_only=true"
    assert flag(argv, "--policy.push_to_hub") == "--policy.push_to_hub=false"
    assert flag(argv, "--dataset.repo_id") == "--dataset.repo_id=lerobot/pusht"
    assert "--dataset.root" not in " ".join(argv) or cfg.dataset_root
    assert flag(argv, "--output_dir") == f"--output_dir={tmp_path / 'out'}"
    assert flag(argv, "--job_name") == "--job_name=job_abc"
    assert flag(argv, "--steps") == "--steps=123"
    assert flag(argv, "--batch_size") == "--batch_size=4"
    assert flag(argv, "--save_freq") == "--save_freq=5000"
    assert flag(argv, "--log_freq") == "--log_freq=100"
    assert flag(argv, "--num_workers") == "--num_workers=4"
    assert flag(argv, "--wandb.enable") == "--wandb.enable=false"
    assert "--policy.type" not in " ".join(argv)


def test_lerobot_options_are_passed_through(tmp_path: Path) -> None:
    cfg = VlaTrainConfig(
        dataset_repo_id="d",
        dataset_root="/data/d",
        wandb="offline",
        lora=True,
        lora_rank=8,
        seed=None,
        extra_args=["--eval.n_episodes=5"],
    )
    argv = build_argv(["conda-run"], cfg, job_id="j", output_dir=tmp_path / "o")
    assert argv[0] == "conda-run"
    assert flag(argv, "--dataset.root") == "--dataset.root=/data/d"
    assert "--wandb.mode=offline" in argv and "--wandb.enable=true" in argv
    assert "--peft.method_type=LORA" in argv and "--peft.r=8" in argv
    assert "--eval.n_episodes=5" in argv
    assert not any(a.startswith("--seed") for a in argv)


def test_lerobot_wandb_modes() -> None:
    assert wandb_args("disabled") == ["--wandb.enable=false"]
    assert "--wandb.mode=online" in wandb_args("wandb_online")
    assert "--wandb.enable=true" in wandb_args("wandb_online")


def test_lerobot_environment_mirrors_and_unbuffered_output() -> None:
    cfg = VlaTrainConfig(dataset_repo_id="d")
    env = hf_env(cfg, platform_endpoint="https://mirror.example", offline=True)
    assert env["HF_ENDPOINT"] == "https://mirror.example"
    assert env["HF_HUB_OFFLINE"] == "1"
    assert env["WANDB_MODE"] == "disabled"
    assert env["PYTHONUNBUFFERED"] == "1"
    assert "HF_ENDPOINT" not in hf_env(cfg, platform_endpoint=None, offline=False)
    override = VlaTrainConfig(dataset_repo_id="d", hf_endpoint="https://other.example")
    assert (
        hf_env(override, platform_endpoint="https://mirror.example", offline=False)["HF_ENDPOINT"]
        == "https://other.example"
    )


@pytest.mark.parametrize(
    "extra",
    [
        ["--output_dir=/elsewhere"],
        ["--output_dir", "/elsewhere"],
        ["--job_name=x"],
        ["--policy.push_to_hub=true"],
        ["steps=5"],
        ["--policy.repo_id=me/model"],
    ],
)
def test_lerobot_rejects_switches_the_platform_owns(extra: list[str]) -> None:
    with pytest.raises(ValidationError, match="extra_args"):
        VlaTrainConfig(dataset_repo_id="d", extra_args=extra)


def test_lerobot_requires_a_dataset() -> None:
    with pytest.raises(ValidationError):
        VlaTrainConfig()
    with pytest.raises(ValidationError):
        VlaTrainConfig(dataset_repo_id="d", steps=0)


def test_lerobot_checkpoint_scan_follows_the_real_layout(tmp_path: Path) -> None:
    def checkpoint(step: str, with_weights: bool = True) -> None:
        base = tmp_path / "checkpoints" / step
        (base / "pretrained_model").mkdir(parents=True)
        (base / "training_state").mkdir()
        (base / "training_state" / "training_step.json").write_text('{"step": ' + str(int(step)) + "}")
        if with_weights:
            (base / "pretrained_model" / "model.safetensors").write_bytes(b"x" * 10)

    checkpoint("005000")
    checkpoint("010000")
    checkpoint("020000", with_weights=False)  # still being written
    (tmp_path / "checkpoints" / "last").symlink_to("010000")
    found = scan_checkpoints(tmp_path)
    assert [c["step"] for c in found] == [5000, 10000]
    assert found[-1]["path"].endswith("010000/pretrained_model") and found[-1]["size_bytes"] == 10
    assert scan_checkpoints(tmp_path / "missing") == []
