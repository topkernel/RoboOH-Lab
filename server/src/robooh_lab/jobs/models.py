"""Job models and the per-kind configs accepted by `POST /api/jobs`.

Config fields map one-to-one onto the real command-line switches of the tool they drive; the
tables in design §5.5 record which switch each one becomes. Everything a beginner should not
have to think about has a default derived from the capability snapshot at submit time.
"""

from __future__ import annotations

from enum import Enum
from typing import Any, Literal

from pydantic import BaseModel, Field, field_validator


class JobKind(str, Enum):
    vla_train = "vla_train"
    rl_train = "rl_train"
    sim_build = "sim_build"
    dataset_export = "dataset_export"
    vla_eval = "vla_eval"
    rl_eval = "rl_eval"
    dry_run = "dry_run"


PARADIGM_OF_KIND = {
    JobKind.vla_train: "vla",
    JobKind.rl_train: "rl",
    JobKind.sim_build: "sim",
    JobKind.dataset_export: "dataset",
    JobKind.vla_eval: "vla",
    JobKind.rl_eval: "rl",
    JobKind.dry_run: "dry",
}


class JobStatus(str, Enum):
    queued = "queued"
    running = "running"
    completed = "completed"
    failed = "failed"
    cancelled = "cancelled"
    interrupted = "interrupted"


TERMINAL_STATUSES = frozenset(
    {JobStatus.completed, JobStatus.failed, JobStatus.cancelled, JobStatus.interrupted}
)

ACTIVE_STATUSES = frozenset({JobStatus.queued, JobStatus.running})


class JobPhase(str, Enum):
    pending = "pending"
    provisioning = "provisioning"
    warmup = "warmup"
    training = "training"
    exporting = "exporting"
    finalizing = "finalizing"


# ---------------------------------------------------------------------------------------------
# configs
# ---------------------------------------------------------------------------------------------
#: Switches the platform owns. `extra_args` may not set them, or it could redirect output,
#: rename the run, or publish a model to the Hub behind the user's back.
LEROBOT_RESERVED = ("--output_dir", "--job_name", "--policy.push_to_hub", "--policy.repo_id")
MJLAB_RESERVED = (
    "--log-root",
    "--agent.experiment-name",
    "--agent.run-name",
    "--agent.upload-model",
)
#: mjrl-lab's `scripts/train.py` (and the `_cli.py` it shares with play and export): what a job
#: settles for itself — what it trains, how, and for how long — and what would make it not be the
#: training it says it is. Spellings as the scripts define them; checked 2026-12-14.
MJRL_RESERVED = (
    "--task",
    "--model",  # the asset: the task's default, whatever the checkout's .env says
    "--scene",  # the world: the task's own (a scene can change the ground)
    "--backend",
    "--device",
    "--num_envs",
    "--max-iterations",
    "--headless",
    "--tensorboard",
    "--no-tensorboard",
    "--logger",
    "--resume",  # from a checkpoint the job's directory does not have
    "--checkpoint",
    "--dry-run",
    "--list",
)


def _check_extra_args(values: list[str], reserved: tuple[str, ...]) -> list[str]:
    for value in values:
        if not value.startswith("--"):
            raise ValueError(f"extra_args 只接受以 -- 开头的开关，收到：{value!r}")
        key = value.split("=", 1)[0]
        if key in reserved:
            raise ValueError(f"{key} 由平台固定注入，不能通过 extra_args 覆盖")
    return values


class VlaTrainConfig(BaseModel):
    policy_path: str = Field(default="lerobot/smolvla_base", min_length=1)
    dataset_repo_id: str = Field(min_length=1, description="数据集的 repo id；本地数据集用作名称")
    dataset_root: str | None = Field(default=None, description="本地 LeRobot 数据集目录（留空则从 Hub 下载）")
    steps: int = Field(default=20_000, ge=1, le=10_000_000)
    batch_size: int = Field(default=8, ge=1, le=256)
    save_freq: int = Field(default=5_000, ge=1)
    log_freq: int = Field(default=100, ge=1)
    num_workers: int = Field(default=4, ge=0, le=64)
    seed: int | None = 1000
    device: str = "cuda"
    freeze_vision_encoder: bool = True
    train_expert_only: bool = True
    wandb: Literal["disabled", "offline", "online"] = "disabled"
    lora: bool = False
    lora_rank: int = Field(default=16, ge=1, le=256)
    hf_endpoint: str | None = Field(default=None, description="Hugging Face 镜像地址；留空用平台配置")
    extra_args: list[str] = Field(default_factory=list)

    @field_validator("extra_args")
    @classmethod
    def _reserved(cls, values: list[str]) -> list[str]:
        return _check_extra_args(values, LEROBOT_RESERVED)


class RlTrainConfig(BaseModel):
    task: str = Field(
        min_length=1,
        description=(
            "任务 ID：mjlab 的（如 Mjlab-Velocity-Flat-Unitree-G1），或 mjrl-lab 仓库的（如 jumper.tripod）"
        ),
    )
    #: "gpu" trains with mjlab on an NVIDIA GPU, "cpu" with mjrl-lab on the processor. "auto" is
    #: settled when the job is accepted, by what this machine can train with.
    backend: Literal["auto", "gpu", "cpu"] = "auto"
    #: Parallel environments, which is PPO's batch size. The default is the GPU's; the processor's
    #: is `RL_CPU_NUM_ENVS`, taken when `backend` is "cpu" and this is left out.
    num_envs: int = Field(default=4096, ge=1, le=1_000_000)
    max_iterations: int = Field(default=300, ge=1, le=1_000_000)
    #: From here to `warmup`, mjlab's script only (jobs/mjrl.py says what becomes of them on the
    #: processor).
    save_interval: int = Field(default=50, ge=1)
    logger: Literal["tensorboard", "wandb_offline", "wandb_online"] = "tensorboard"
    video: bool = True
    video_interval: int = Field(default=2000, ge=1)
    video_length: int = Field(default=200, ge=1)
    gpu_ids: list[int] | Literal["all"] = Field(default_factory=lambda: [0])
    warmup: bool = True
    extra_args: list[str] = Field(default_factory=list)

    @field_validator("extra_args")
    @classmethod
    def _reserved(cls, values: list[str]) -> list[str]:
        return _check_extra_args(values, MJLAB_RESERVED)


class SimBuildConfig(BaseModel):
    checkpoint_id: str = Field(min_length=1)
    task: str | None = Field(default=None, description="任务 ID；留空则取检查点所属作业的任务")
    #: An mjrl-lab checkout whose `tasks.registry` knows the task; None for mjlab's own registry.
    repo: str | None = Field(
        default=None, description="任务所在仓库的根目录（mjrl-lab）；留空则任务来自 mjlab 自己的登记表"
    )
    #: Where the scene sits in the course and in the field, as a bundle's `classification`;
    #: None puts it under reinforcement learning and the task's robot.
    classification: dict[str, Any] | None = None
    project_name: str = "RoboOH-Lab"
    #: The environment the build runs in: the one that knows the task. None is the one the
    #: checkpoint was trained in (mjrl-lab for the processor, mjlab for the GPU, mjswan otherwise).
    toolchain: str | None = Field(default=None, pattern=r"^[a-z][a-z0-9_-]{0,31}$")


class DatasetExportConfig(BaseModel):
    dataset_id: str = Field(min_length=1)


class VlaEvalConfig(BaseModel):
    checkpoint_id: str = Field(min_length=1)
    env_type: str = Field(min_length=1, description="评估环境类型，如 pusht / aloha / gym_manipulator")
    n_episodes: int = Field(default=10, ge=1, le=10_000)
    batch_size: int = Field(default=10, ge=1)
    extra_args: list[str] = Field(default_factory=list)

    @field_validator("extra_args")
    @classmethod
    def _reserved(cls, values: list[str]) -> list[str]:
        return _check_extra_args(values, ("--output_dir", "--policy.push_to_hub"))


class RlEvalConfig(BaseModel):
    checkpoint_id: str = Field(min_length=1)
    task: str | None = None
    num_envs: int = Field(default=1, ge=1)
    video: bool = True


class DryRunConfig(BaseModel):
    script: Literal["ok", "fail", "slow", "no_output"] = "ok"
    lines: int = Field(default=60, ge=1, le=10_000)
    #: Hold the GPU slot for the run, so queueing can be demonstrated without a real training job.
    gpu: bool = False


CONFIG_MODEL_OF_KIND: dict[JobKind, type[BaseModel]] = {
    JobKind.vla_train: VlaTrainConfig,
    JobKind.rl_train: RlTrainConfig,
    JobKind.sim_build: SimBuildConfig,
    JobKind.dataset_export: DatasetExportConfig,
    JobKind.vla_eval: VlaEvalConfig,
    JobKind.rl_eval: RlEvalConfig,
    JobKind.dry_run: DryRunConfig,
}


# ---------------------------------------------------------------------------------------------
# the job record
# ---------------------------------------------------------------------------------------------
class Job(BaseModel):
    id: str
    kind: JobKind
    paradigm: str
    title: str
    status: JobStatus = JobStatus.queued
    phase: JobPhase = JobPhase.pending
    config: dict[str, Any] = Field(default_factory=dict)
    created_at: str
    started_at: str | None = None
    finished_at: str | None = None
    #: What actually ran (the current or last stage), so a run can be reproduced by hand.
    argv: list[str] | None = None
    cwd: str | None = None
    env_overrides: dict[str, str] = Field(default_factory=dict)
    stages: list[dict[str, Any]] = Field(default_factory=list)
    exit_code: int | None = None
    error: str | None = None
    pid: int | None = None
    uses_gpu: bool = False
    metrics: dict[str, Any] = Field(default_factory=lambda: {"count": 0, "latest": {}, "last_step": None})
    artifacts: dict[str, Any] = Field(default_factory=dict)
    warnings: list[str] = Field(default_factory=list)
    output_dir: str | None = None

    @property
    def is_terminal(self) -> bool:
        return self.status in TERMINAL_STATUSES

    @property
    def is_active(self) -> bool:
        return self.status in ACTIVE_STATUSES

    @property
    def progress(self) -> float | None:
        """Fraction of the configured work done, when the config names a total."""
        total = (
            self.config.get("steps") if self.kind == JobKind.vla_train else self.config.get("max_iterations")
        )
        done = self.metrics.get("last_step")
        if not total or done is None:
            return None
        return min(1.0, float(done) / float(total))
