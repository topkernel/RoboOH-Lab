"""Training a locomotion policy on the processor, with mjrl-lab.

mjrl-lab (the `jumper` repository) carries mjlab and rsl_rl and adds a backend that runs native
MuJoCo on several threads: it trains where there is no NVIDIA GPU. Its `scripts/train.py` and the
`_cli.py` it shares with play and export were read on 2026-12-14, and a run of each was watched:

* the log directory is `logs/<model>/<task>/<timestamp>` under the working directory — there is
  no switch for the root — and is printed *relative*, so the platform runs the script from the
  job's directory (nothing lands in the checkout) and resolves the path against it;
* every checkpoint save exports an ONNX beside the `.pt`, named after the run and written again
  at each save: one export for the whole run, the newest checkpoint's (`scan_run` says so);
* `--no-tensorboard` only stops it serving TensorBoard: the scalars still land in
  `events.out.tfevents.*` under the run directory, which is where the metrics come from;
* `--num_envs` and `--max-iterations` are the script's spellings (mjlab's are dotted), and the
  latter counts what *this* run does, on top of whatever a resumed checkpoint already has;
* the checkout's `.env` — and a `.env.local`, should there be one — supplies defaults for
  anything the command line leaves out, and the committed one does not suit a job: it names a
  task and an asset, and 4096 environments. What the platform decides is on the command line;
  the asset and the scene are pinned in the environment, empty, which that reader takes as unset:
  the task's own.

What it prints per iteration is rsl_rl's, which the mjlab executor already reads; this class
adds the command line and the run directory.

Measured on a 32-core machine: 64 environments of `jumper.tripod` take 0.55–0.65 s an iteration.
"""

from __future__ import annotations

import re
from collections.abc import Iterable
from pathlib import Path
from typing import Any

from ..toolchains import Toolchain
from .executor import PlanError, Stage
from .mjlab import MjlabParseState, MjlabTrainExecutor, scan_run
from .models import (
    MJRL_RESERVED,
    JobPhase,
    RlTrainConfig,
)

_RUN_DIR = re.compile(r"\[mjrl\] log directory\s*(\S+)")
#: `[mjrl] task=jumper.tripod model=/path/to/jumper.xml`: what the run is training, as it says.
_TRAINING = re.compile(r"\[mjrl\] task=(\S+) model=(\S+)")
#: `[mjrl] warning: <text>`: a note the script prints on the run it was asked for — that the number
#: of environments is not the one its hyper-parameters were tuned for, say. Kept with the job, so
#: that it is seen beside the curves and not only in the log.
_WARNING = re.compile(r"\[mjrl\] warning:\s*(.+)")
_TRAIN_SCRIPT = Path("scripts") / "train.py"
STAGE_ENV = {
    "PYTHONUNBUFFERED": "1",
    # An empty value counts as unset to that reader (shell environment > .env.local > .env).
    "MJRL_MODEL": "",
    "MJRL_SCENE": "",
}

#: What only mjlab's script has. A job on the processor asks for none of it: checkpoints come at
#: the interval of the task's own configuration (every 50 iterations for `jumper.tripod`), nothing
#: is filmed, TensorBoard event files are the only log, and there is no GPU to pick or to warm up.
#: Left out of the job's config, so that the config says no more than the job does; asked for by
#: name, it is refused when the job is submitted, with the reason here.
MJLAB_ONLY = {
    "save_interval": "mjrl-lab 按任务自己的配置保存检查点，不在这里定",
    "video": "mjrl-lab 的训练脚本不录视频",
    "video_interval": "mjrl-lab 的训练脚本不录视频",
    "video_length": "mjrl-lab 的训练脚本不录视频",
    "logger": "mjrl-lab 的训练脚本只写 TensorBoard 事件文件",
    "gpu_ids": "mjrl-lab 的 CPU 后端不用显卡",
    "warmup": "mjlab 用它在正式训练前试跑一次，提前暴露 CUDA/ROCm 的问题；mjrl-lab 的 CPU 后端不需要",
}


def reserved_arg(cfg: RlTrainConfig) -> str | None:
    """Why the first of `extra_args` the platform settles itself cannot be set; None if none is."""
    for value in cfg.extra_args:
        key = value.split("=", 1)[0]
        if key in MJRL_RESERVED:
            return f"{key} 由平台决定，不能通过 extra_args 覆盖"
    return None


def checkout_of(toolchain: Toolchain) -> Path:
    """The mjrl-lab repository the toolchain points at; a PlanError when it points at nothing."""
    project = toolchain.settings.project
    repo = project.expanduser() if project else None
    if repo is None or not (repo / _TRAIN_SCRIPT).is_file():
        raise PlanError(
            "toolchains.mjrl 没有指向一个 mjrl-lab 仓库："
            "设置 project 为仓库根目录（其中应有 scripts/train.py）"
        )
    return repo


def build_stage_argv(toolchain: Toolchain, repo: Path, cfg: RlTrainConfig) -> list[str]:
    """The training run: native MuJoCo, on the processor, without a viewer."""
    return toolchain.command(
        [
            "python",
            str(repo / _TRAIN_SCRIPT),
            "--task",
            cfg.task,
            "--backend",
            "native",
            "--device",
            "cpu",
            "--num_envs",
            str(cfg.num_envs),
            "--max-iterations",
            str(cfg.max_iterations),
            "--headless",
            "--no-tensorboard",
            *cfg.extra_args,
        ]
    )


def resolve_run_dir(state: MjlabParseState, job_dir: Path) -> Path | None:
    """Where the run said it logs, as an absolute path: it printed it relative to where it ran."""
    if state.run_dir is None:
        return None
    if state.run_dir.is_absolute():
        return state.run_dir
    state.run_dir = (job_dir / state.run_dir).resolve()
    return state.run_dir


class MjrlTrainExecutor(MjlabTrainExecutor):
    """The processor's backend. It reads rsl_rl's output the way the mjlab executor does."""

    def title(self, config: dict[str, Any]) -> str:
        return f"强化学习 · {config.get('task', '')}（CPU）"

    def uses_gpu(self, config: dict[str, Any]) -> bool:
        return False

    async def plan(self, job_id: str, config: dict[str, Any], job_dir: Path) -> list[Stage]:
        cfg = RlTrainConfig.model_validate(config)
        reserved = reserved_arg(cfg)
        if reserved:
            raise PlanError(reserved)
        toolchain = self.toolchain("mjrl")
        location = await toolchain.locate()
        if not location.ok:
            raise PlanError(location.reason or "mjrl-lab 环境不可用")
        repo = checkout_of(toolchain)
        return [
            Stage(
                name="train",
                phase=JobPhase.training,
                argv=build_stage_argv(toolchain, repo, cfg),
                # The script logs under the working directory: the job's, never the checkout's.
                cwd=job_dir,
                # In mjrl-lab's own environment, not the kind's default (mjlab's).
                toolchain="mjrl",
                env=STAGE_ENV,
                label="mjrl-lab train (CPU)",
            )
        ]

    def parse_line(
        self, state: MjlabParseState, stream: str, line: str, stage_name: str = ""
    ) -> Iterable[dict[str, Any]]:
        events: list[dict[str, Any]] = []
        match = _RUN_DIR.search(line)
        if match:
            state.run_dir = Path(match.group(1))
            events.append({"type": "status", "data": {"detail": "run_dir", "run_dir": match.group(1)}})
        found = _TRAINING.search(line)
        if found:
            events.append(
                {
                    "type": "status",
                    "data": {"detail": "training", "task": found.group(1), "asset": found.group(2)},
                }
            )
        noted = _WARNING.search(line)
        if noted:
            events.append({"type": "warning", "data": {"detail": "script", "reason": noted.group(1)}})
        return [*events, *super().parse_line(state, stream, line, stage_name)]

    async def poll(
        self, job_dir: Path, state: MjlabParseState, stage_name: str = ""
    ) -> Iterable[dict[str, Any]]:
        resolve_run_dir(state, job_dir)
        return await super().poll(job_dir, state, stage_name)

    async def finalize(
        self, job_dir: Path, config: dict[str, Any], state: Any, succeeded: bool
    ) -> dict[str, Any]:
        parse: MjlabParseState = state if isinstance(state, MjlabParseState) else MjlabParseState()
        run_dir = resolve_run_dir(parse, job_dir)
        if run_dir is None or not run_dir.is_dir():
            # The run never said where it logs (it died first): the newest directory it was told to write.
            written = sorted(path for path in (job_dir / "logs").glob("*/*/*") if path.is_dir())
            run_dir = written[-1] if written else None
        found = (
            scan_run(run_dir)
            if run_dir and run_dir.is_dir()
            else {"checkpoints": [], "onnx": [], "videos": []}
        )
        return {"run_dir": str(run_dir) if run_dir else None, **found, "backend": "cpu"}
