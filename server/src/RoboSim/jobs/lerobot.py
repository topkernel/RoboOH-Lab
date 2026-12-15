"""Imitation-learning jobs: fine-tune a VLA with `lerobot-train`.

Every switch below was checked against `lerobot-train --help` of lerobot 0.4.4 and against
`lerobot/configs/train.py`:

* the policy must be loaded through `--policy.path=<pretrained>`; `--policy.type` alone starts an
  expert from scratch instead of fine-tuning;
* `output_dir` must not already exist unless resuming, so each job gets a fresh directory;
* metrics only reach stdout when W&B is off, and stdout is unbuffered so they arrive promptly.
"""

from __future__ import annotations

import re
from collections.abc import Iterable
from pathlib import Path
from typing import Any

from ..metrics.lerobot_parser import LerobotParseState, parse_line
from ..process import run_capture
from ..store import read_json
from .executor import Executor, PlanError, Stage
from .models import JobKind, JobPhase, VlaTrainConfig

_CHECKPOINT_WEIGHTS = "pretrained_model/model.safetensors"
_STEP_DIRS = re.compile(r"^\d{6,}$")

_ENV = {
    # Without this, a piped python buffers stdout and the metric stream arrives in bursts.
    "PYTHONUNBUFFERED": "1",
    "TOKENIZERS_PARALLELISM": "false",
    "HF_HUB_DOWNLOAD_TIMEOUT": "60",
}


def wandb_args(mode: str) -> list[str]:
    if mode == "disabled":
        return ["--wandb.enable=false"]
    return [
        f"--wandb.mode={mode.removeprefix('wandb_')}",
        "--wandb.enable=true",
        "--wandb.project=RoboSim",
    ]


def lora_args(config: VlaTrainConfig) -> list[str]:
    return ["--peft.method_type=LORA", f"--peft.r={config.lora_rank}"] if config.lora else []


def build_argv(prefix: list[str], config: VlaTrainConfig, *, job_id: str, output_dir: Path) -> list[str]:
    """The full `lerobot-train` command line. `prefix` is the toolchain's launcher (often empty)."""
    return [
        *prefix,
        "lerobot-train",
        f"--policy.path={config.policy_path}",
        f"--policy.device={config.device}",
        # The pretrained default; written out so the run is reproducible from `job.argv` alone.
        f"--policy.freeze_vision_encoder={str(config.freeze_vision_encoder).lower()}",
        f"--policy.train_expert_only={str(config.train_expert_only).lower()}",
        "--policy.push_to_hub=false",
        f"--dataset.repo_id={config.dataset_repo_id}",
        *([f"--dataset.root={config.dataset_root}"] if config.dataset_root else []),
        f"--output_dir={output_dir}",
        f"--job_name={job_id}",
        f"--steps={config.steps}",
        f"--batch_size={config.batch_size}",
        f"--save_freq={config.save_freq}",
        f"--log_freq={config.log_freq}",
        f"--num_workers={config.num_workers}",
        *([f"--seed={config.seed}"] if config.seed is not None else []),
        "--save_checkpoint=true",
        *wandb_args(config.wandb),
        *lora_args(config),
        *config.extra_args,
    ]


def hf_env(config: VlaTrainConfig, *, platform_endpoint: str | None, offline: bool) -> dict[str, str]:
    env = dict(_ENV)
    endpoint = config.hf_endpoint or platform_endpoint
    if endpoint:
        env["HF_ENDPOINT"] = endpoint
    if offline:
        env["HF_HUB_OFFLINE"] = "1"
    if config.wandb == "disabled":
        env["WANDB_MODE"] = "disabled"
    return env


def scan_checkpoints(output_dir: Path) -> list[dict[str, Any]]:
    """LeRobot's layout: <output>/checkpoints/<step>/pretrained_model/model.safetensors."""
    checkpoints: list[dict[str, Any]] = []
    root = output_dir / "checkpoints"
    if not root.is_dir():
        return checkpoints
    for step_dir in sorted(root.iterdir()):
        if not step_dir.is_dir() or not _STEP_DIRS.match(step_dir.name):
            continue
        weights = step_dir / _CHECKPOINT_WEIGHTS
        if not weights.is_file():
            continue
        record = read_json(step_dir / "training_state" / "training_step.json") or {}
        checkpoints.append(
            {
                "step": int(record.get("step", step_dir.name)),
                "path": str(step_dir / "pretrained_model"),
                "weights": str(weights),
                "size_bytes": weights.stat().st_size,
            }
        )
    return checkpoints


class LerobotTrainExecutor(Executor):
    kind = JobKind.vla_train

    @property
    def model(self) -> type[VlaTrainConfig]:
        return VlaTrainConfig

    def title(self, config: dict[str, Any]) -> str:
        name = config.get("policy_path", "smolvla").split("/")[-1]
        return f"模仿学习 · {name} · {config.get('dataset_repo_id', '')}"

    def uses_gpu(self, config: dict[str, Any]) -> bool:
        return config.get("device", "cuda") != "cpu"

    async def plan(self, job_id: str, config: dict[str, Any], job_dir: Path) -> list[Stage]:
        cfg = VlaTrainConfig.model_validate(config)
        toolchain = self.toolchain("lerobot")
        location = await toolchain.locate()
        if not location.ok:
            raise PlanError(location.reason or "LeRobot 环境不可用")
        if cfg.lora:
            status = await self.toolchain_status("lerobot")
            if not status.details.get("peft"):
                raise PlanError("LoRA 微调需要在 LeRobot 环境中安装 peft：pip install 'lerobot[peft]'")
        if cfg.dataset_root and not Path(cfg.dataset_root).expanduser().is_dir():
            raise PlanError(f"数据集目录不存在：{cfg.dataset_root}")
        output_dir = job_dir / "output"
        argv = build_argv(toolchain.command([]), cfg, job_id=job_id, output_dir=output_dir)
        return [
            Stage(
                name="train",
                phase=JobPhase.training,
                argv=argv,
                cwd=job_dir,
                env=hf_env(
                    cfg,
                    platform_endpoint=self.settings.training.hf_endpoint,
                    offline=self.settings.training.hf_hub_offline,
                ),
                label="lerobot-train",
            )
        ]

    def create_state(self, config: dict[str, Any]) -> LerobotParseState:
        return LerobotParseState(log_freq=int(config.get("log_freq", 100)))

    def parse_line(self, state: LerobotParseState, stream: str, line: str) -> Iterable[dict[str, Any]]:
        return parse_line(state, line)

    async def finalize(
        self, job_dir: Path, config: dict[str, Any], state: Any, succeeded: bool
    ) -> dict[str, Any]:
        output_dir = job_dir / "output"
        checkpoints = scan_checkpoints(output_dir)
        media = (
            sorted(str(p.relative_to(job_dir)) for p in output_dir.rglob("*.mp4"))
            if output_dir.is_dir()
            else []
        )
        return {
            "output_dir": str(output_dir) if output_dir.is_dir() else None,
            "checkpoints": len(checkpoints),
            "latest_checkpoint": checkpoints[-1] if checkpoints else None,
            "media": media,
        }

    async def check_dataset(self, repo_id: str, root: str | None) -> dict[str, Any]:
        """One cheap probe of the dataset before a long run: can this environment load its metadata?

        Loading the full dataset is what training does anyway; this only catches the common
        mistakes (unknown repo id, unreachable Hub without a mirror, missing local directory).
        """
        toolchain = self.toolchain("lerobot")
        code = (
            "import json, sys\n"
            "from lerobot.datasets.lerobot_dataset import LeRobotDataset\n"
            "meta = LeRobotDataset(repo_id=sys.argv[1], root=sys.argv[2] or None).meta.info\n"
            "print('RoboSim_PROBE ' + json.dumps({'episodes': meta.total_episodes, 'fps': meta.fps}))\n"
        )
        env = await self.toolchain_env("lerobot", {"HF_HUB_OFFLINE": "0"})
        endpoint = self.settings.training.hf_endpoint
        if endpoint:
            env["HF_ENDPOINT"] = endpoint
        result = await run_capture(
            [*toolchain.command([]), "python", "-c", code, repo_id, root or ""],
            timeout=120,
            env=env,
        )
        lines = reversed(result.stdout.splitlines())
        marker = next((ln for ln in lines if ln.startswith("RoboSim_PROBE")), None)
        return {
            "ok": marker is not None,
            "detail": marker.removeprefix("RoboSim_PROBE ")
            if marker
            else (result.stderr[-400:] or result.error),
        }
