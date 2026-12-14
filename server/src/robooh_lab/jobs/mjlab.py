"""Reinforcement-learning jobs: train a locomotion policy with mjlab.

Switches were checked against `src/mjlab/scripts/train.py` and `rl/config.py` in the mjlab
repository:

* the log directory defaults to `logs/rsl_rl` relative to the working directory, so the platform
  passes an absolute `--log-root` and names the experiment after the job;
* every checkpoint save also exports an ONNX copy next to the `.pt`, which is what the browser
  replay build consumes, so nothing here depends on the W&B cloud;
* with `--agent.logger tensorboard` the scalars land in `events.out.tfevents.*` under the run
  directory, read incrementally by `metrics.tfrecord`.
"""

from __future__ import annotations

import re
from collections.abc import Iterable
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from ..metrics.tfrecord import canonical_tag, event_files, read_scalars
from .executor import Executor, PlanError, Stage
from .models import JobKind, JobPhase, RlTrainConfig

_RUN_DIR = re.compile(r"Logging experiment in directory:\s*(\S+)")
_ITERATION = re.compile(r"Learning iteration\s+(\d+)\s*/\s*(\d+)")
#: rsl-rl's per-iteration console lines. TensorBoard is the primary source; these only give
#: early feedback before the first event file appears, and are best-effort. The first two are
#: rsl_rl's today (watched on 2026-12-14); the others are older printings of the same numbers.
_STDOUT_SCALARS = (
    (re.compile(r"Mean reward:\s*(-?[\d.]+)"), "train/mean_reward"),
    (re.compile(r"Mean episode length:\s*(-?[\d.]+)"), "train/mean_episode_length"),
    (re.compile(r"Total (?:timesteps|steps):\s*(-?[\d.]+)"), "perf/total_timesteps"),
    (re.compile(r"(?:\bFPS|Steps per second):\s*(-?[\d.]+)"), "perf/fps"),
)
_CHECKPOINT = re.compile(r"^model_(\d+)\.pt$")
_ONNX_STEP = re.compile(r"(\d+)\.onnx$")
#: An export named after the run it lies in (`2026-12-14_21-13-20.onnx`): the one mjlab's runners
#: write, beside the checkpoint and again at every save (`_get_export_paths`, mjlab/rl/runner.py).
#: Its last digits are seconds, not a step — read as a step, "21-13-50" would land on model_50.
_RUN_EXPORT = re.compile(r"^\d{4}-\d{2}-\d{2}[T_]\d{2}[-:]\d{2}[-:]\d{2}(\.\d+)?\.onnx$")
#: rsl_rl's logger writes two of its scalars a second time against the seconds elapsed rather than
#: the iteration: `Train/mean_reward/time` and `Train/mean_episode_length/time` (rsl_rl/utils/
#: logger.py, read 2026-12-14). The same two numbers on another axis, so they are left out: every
#: point's step is then an iteration — and a run of 120 iterations that took 164 seconds is not
#: reported as past its 164th. Reward against time is the per-iteration series, read by timestamp.
_TIME_AXIS = re.compile(r"/time$")

_ENV = {"PYTHONUNBUFFERED": "1"}


@dataclass
class MjlabParseState:
    run_dir: Path | None = None
    warmup_run_dir: Path | None = None
    #: Bytes of each event file already read, keyed by path.
    offsets: dict[str, int] = field(default_factory=dict)
    iteration: int | None = None
    last_step: int | None = None
    scalars_read: int = 0
    saw_traceback: bool = False

    def as_dict(self) -> dict:
        return {
            "run_dir": str(self.run_dir) if self.run_dir else None,
            "iteration": self.iteration,
            "last_step": self.last_step,
            "scalars_read": self.scalars_read,
        }


def gpu_args(gpu_ids: list[int] | str) -> list[str]:
    if gpu_ids == "all":
        return ["--gpu-ids", "all"]
    return ["--gpu-ids", *(str(i) for i in gpu_ids)] if gpu_ids else []


def common_args(
    cfg: RlTrainConfig, *, log_root: Path, experiment: str, run_name: str, video: bool
) -> list[str]:
    """Switches every stage shares. `video` is written as exactly one of its two boolean forms:
    a tyro flag given both ways (`--no-video` and `--video`) is ambiguous."""
    return [
        "train",
        cfg.task,
        f"--log-root={log_root}",
        f"--agent.experiment-name={experiment}",
        f"--agent.run-name={run_name}",
        "--video" if video else "--no-video",
        *gpu_args(cfg.gpu_ids),
    ]


def build_stage_argv(prefix: list[str], cfg: RlTrainConfig, *, job_id: str, log_root: Path) -> list[str]:
    """The real training run."""
    logger = {"tensorboard": "tensorboard", "wandb_offline": "wandb", "wandb_online": "wandb"}[cfg.logger]
    return [
        *prefix,
        *common_args(cfg, log_root=log_root, experiment=job_id, run_name=job_id, video=cfg.video),
        *(
            [f"--video-interval={cfg.video_interval}", f"--video-length={cfg.video_length}"]
            if cfg.video
            else []
        ),
        f"--env.scene.num-envs={cfg.num_envs}",
        f"--agent.max-iterations={cfg.max_iterations}",
        f"--agent.save-interval={cfg.save_interval}",
        f"--agent.logger={logger}",
        *cfg.extra_args,
    ]


def build_warmup_argv(prefix: list[str], cfg: RlTrainConfig, *, job_id: str, log_root: Path) -> list[str]:
    """One iteration on one environment: triggers whatever first-run compilation the backend
    needs and surfaces a CUDA/ROCm mismatch before the long run starts."""
    return [
        *prefix,
        *common_args(
            cfg,
            log_root=log_root / "warmup",
            experiment=f"{job_id}_warmup",
            run_name="warmup",
            video=False,
        ),
        "--env.scene.num-envs=1",
        "--agent.max-iterations=1",
        "--agent.save-interval=1",
        "--agent.logger=tensorboard",
    ]


def stage_env(cfg: RlTrainConfig) -> dict[str, str]:
    env = dict(_ENV)
    if cfg.logger == "wandb_offline":
        env["WANDB_MODE"] = "offline"
    elif cfg.logger == "wandb_online":
        env["WANDB_MODE"] = "online"
    else:
        env["WANDB_MODE"] = "disabled"
    return env


def _export_step(name: str) -> int | None:
    """The step an export is named for (`model_50.onnx`, `policy_50.onnx`); None when it is not
    named for one — a run's own export, or a bare `policy.onnx`."""
    if _RUN_EXPORT.match(name):
        return None
    found = _ONNX_STEP.search(name)
    return int(found.group(1)) if found else None


def scan_run(run_dir: Path) -> dict[str, Any]:
    """Checkpoints, exported ONNX files and videos in one mjlab run directory."""
    checkpoints: list[dict[str, Any]] = []
    onnx_files: list[dict[str, Any]] = []
    videos: list[str] = []
    if run_dir.is_dir():
        # By step, not by name: as text "model_100.pt" sorts before "model_50.pt".
        files = sorted(
            (p for p in run_dir.iterdir() if p.is_file()),
            key=lambda p: (int(m.group(1)) if (m := _CHECKPOINT.match(p.name)) else -1, p.name),
        )
        for path in files:
            match = _CHECKPOINT.match(path.name)
            if match:
                checkpoints.append(
                    {
                        "step": int(match.group(1)),
                        "path": str(path),
                        "size_bytes": path.stat().st_size,
                    }
                )
            elif path.suffix == ".onnx":
                onnx_files.append(
                    {
                        "step": _export_step(path.name),
                        "path": str(path),
                        "size_bytes": path.stat().st_size,
                    }
                )
        videos = (
            sorted(str(p.relative_to(run_dir)) for p in (run_dir / "videos").rglob("*.mp4"))
            if (run_dir / "videos").is_dir()
            else []
        )
    for checkpoint in checkpoints:
        checkpoint["onnx"] = next((o["path"] for o in onnx_files if o["step"] == checkpoint["step"]), None)
    # The exports not named for a step. A run's own is written again at every save, so it is the
    # newest checkpoint saved no later than it was; one export beside one checkpoint is that one's.
    unnamed = [o for o in onnx_files if o["step"] is None]
    if unnamed and checkpoints:
        export = max(unnamed, key=lambda o: Path(o["path"]).stat().st_mtime)
        written = Path(export["path"]).stat().st_mtime
        saved = [c for c in checkpoints if c["onnx"] is None and Path(c["path"]).stat().st_mtime <= written]
        owner = saved[-1] if saved else (checkpoints[0] if len(checkpoints) == 1 else None)
        if owner is not None:
            owner["onnx"] = export["path"]
    return {"checkpoints": checkpoints, "onnx": onnx_files, "videos": videos}


class MjlabTrainExecutor(Executor):
    kind = JobKind.rl_train

    @property
    def model(self) -> type[RlTrainConfig]:
        return RlTrainConfig

    def title(self, config: dict[str, Any]) -> str:
        return f"强化学习 · {config.get('task', '')}"

    def uses_gpu(self, config: dict[str, Any]) -> bool:
        return True

    async def plan(self, job_id: str, config: dict[str, Any], job_dir: Path) -> list[Stage]:
        cfg = RlTrainConfig.model_validate(config)
        toolchain = self.toolchain("mjlab")
        location = await toolchain.locate()
        if not location.ok:
            raise PlanError(location.reason or "mjlab 环境不可用")
        status = await self.toolchain_status("mjlab")
        if not status.details.get("gpu_ready"):
            raise PlanError(status.reason or "mjlab 的 GPU 后端不可用")
        log_root = job_dir / "logs"
        prefix = toolchain.command([])
        env = stage_env(cfg)
        stages = [
            Stage(
                name="warmup",
                phase=JobPhase.warmup,
                argv=build_warmup_argv(prefix, cfg, job_id=job_id, log_root=log_root),
                cwd=location.root,
                toolchain="mjlab",
                env=env,
                label="mjlab warm-up (1 iteration)",
            ),
            Stage(
                name="train",
                phase=JobPhase.training,
                argv=build_stage_argv(prefix, cfg, job_id=job_id, log_root=log_root),
                cwd=location.root,
                toolchain="mjlab",
                env=env,
                label="mjlab train",
            ),
        ]
        return stages[1:] if not cfg.warmup else stages

    def create_state(self, config: dict[str, Any]) -> MjlabParseState:
        return MjlabParseState()

    def parse_line(
        self, state: MjlabParseState, stream: str, line: str, stage_name: str = ""
    ) -> Iterable[dict[str, Any]]:
        events: list[dict[str, Any]] = []
        match = _RUN_DIR.search(line)
        if match:
            # mjlab resolves this path before printing it, so it is absolute.
            run_dir = Path(match.group(1))
            if stage_name == "warmup":
                state.warmup_run_dir = run_dir
                return [
                    {
                        "type": "status",
                        "data": {"detail": "warmup_run_dir", "run_dir": str(run_dir)},
                    }
                ]
            state.run_dir = run_dir
            events.append({"type": "status", "data": {"detail": "run_dir", "run_dir": str(run_dir)}})
        match = _ITERATION.search(line)
        if match:
            state.iteration = int(match.group(1))
            state.last_step = state.iteration
        for pattern, name in _STDOUT_SCALARS:
            found = pattern.search(line)
            if found:
                events.append(
                    {
                        "type": "metric",
                        "data": {
                            "step": state.iteration,
                            "name": name,
                            "value": float(found.group(1)),
                            "source": "stdout",
                        },
                    }
                )
        if line.lstrip().startswith("Traceback (most recent call last)"):
            state.saw_traceback = True
            events.append({"type": "error", "data": {"detail": "traceback", "line": line[-400:]}})
        return events

    async def poll(
        self, job_dir: Path, state: MjlabParseState, stage_name: str = ""
    ) -> Iterable[dict[str, Any]]:
        run_dir = state.run_dir
        if run_dir is None or not run_dir.is_dir():
            return ()
        points: list[dict[str, Any]] = []
        for path in event_files(run_dir):
            key = str(path)
            scalars, new_offset = read_scalars(path, state.offsets.get(key, 0))
            state.offsets[key] = new_offset
            for scalar in scalars:
                if _TIME_AXIS.search(scalar.tag):
                    continue
                points.append(
                    {
                        "step": scalar.step,
                        "name": canonical_tag(scalar.tag),
                        "value": scalar.value,
                        "timestamp": scalar.wall_time,
                        "source": "tensorboard",
                    }
                )
        state.scalars_read += len(points)
        if points:
            # Never behind what the console already counted: the records arrive a moment later.
            state.last_step = max(state.last_step or 0, *(p["step"] for p in points))
        return ({"type": "metrics", "data": {"points": points}},) if points else ()

    async def finalize(
        self, job_dir: Path, config: dict[str, Any], state: Any, succeeded: bool
    ) -> dict[str, Any]:
        run_dir = state.run_dir if state else None
        if (run_dir is None or not run_dir.is_dir()) and (job_dir / "logs" / job_dir.name).is_dir():
            # The run never printed its directory (it died first); look where it was told to write.
            candidates = sorted((job_dir / "logs" / job_dir.name).iterdir())
            run_dir = candidates[-1] if candidates else None
        found = (
            scan_run(run_dir)
            if run_dir and run_dir.is_dir()
            else {"checkpoints": [], "onnx": [], "videos": []}
        )
        return {"run_dir": str(run_dir) if run_dir else None, **found}
