"""Reinforcement learning on whichever backend the machine has.

Two executors answer for the one job kind: mjlab's, on an NVIDIA GPU, and mjrl-lab's, on the
processor. Which one a job uses is its config's `backend` — "gpu", "cpu", or "auto", which is
settled when the job is accepted, by what this machine can train with.

The job manager creates a job's reading state before it asks for its stages, so the state holds
both backends' and the stages say whose they are: a stage is named `<backend>:<stage>`.
"""

from __future__ import annotations

from dataclasses import dataclass, replace
from pathlib import Path
from typing import Any

from pydantic import BaseModel, ValidationError

from ..platform.capabilities import RL_CPU_MAX_ITERATIONS, RL_CPU_NUM_ENVS
from .executor import Executor, PlanError, Stage
from .mjlab import MjlabTrainExecutor
from .mjrl import MJLAB_ONLY, MjrlTrainExecutor, reserved_arg
from .models import JobKind, RlTrainConfig

BACKENDS = ("gpu", "cpu")


@dataclass
class RlState:
    """Both backends' reading state; which one is in play is read off the stage's name."""

    inner: dict[str, Any]
    chosen: str | None = None


def split_stage(stage_name: str) -> tuple[str | None, str]:
    backend, _, name = stage_name.partition(":")
    return (backend, name) if backend in BACKENDS else (None, stage_name)


class RlTrainExecutor(Executor):
    kind = JobKind.rl_train

    def __init__(
        self,
        settings: Any,
        registry: Any,
        *,
        gpu: Executor | None = None,
        cpu: Executor | None = None,
    ) -> None:
        super().__init__(settings, registry)
        self.backends: dict[str, Executor] = {
            "gpu": gpu if gpu is not None else MjlabTrainExecutor(settings, registry),
            "cpu": cpu if cpu is not None else MjrlTrainExecutor(settings, registry),
        }
        #: The backend each accepted job got, by job id: `finalize` is not told it.
        self._chosen: dict[str, str] = {}

    @property
    def model(self) -> type[BaseModel]:
        return RlTrainConfig

    def defaults(self) -> dict[str, Any]:
        """What a job of each backend takes when its config says nothing — a form is filled from
        this. On the processor, none of what only mjlab's script has is there (jobs/mjrl.py)."""
        # `task` is chosen from the task list, so it has no default; it is built unvalidated.
        processor = RlTrainConfig.model_construct(
            task="", backend="cpu", num_envs=RL_CPU_NUM_ENVS, max_iterations=RL_CPU_MAX_ITERATIONS
        )
        return {
            "gpu": RlTrainConfig.model_construct(task="", backend="gpu").model_dump(),
            "cpu": processor.model_dump(exclude=set(MJLAB_ONLY)),
            "mjlab_only": dict(MJLAB_ONLY),
        }

    def title(self, config: dict[str, Any]) -> str:
        task = config.get("task", "")
        if config.get("backend") == "gpu":
            return f"强化学习 · {task}"
        return f"强化学习 · {task}（CPU）"

    def uses_gpu(self, config: dict[str, Any]) -> bool:
        return config.get("backend") == "gpu"

    def validate(self, config: dict[str, Any]) -> dict[str, Any]:
        """The config with `backend` settled and, on the processor, made the processor's own."""
        model = RlTrainConfig.model_validate(config)
        given = set(model.model_fields_set)
        if model.backend == "auto":
            model.backend = self._auto_backend()
        return self._on_processor(model, given) if model.backend == "cpu" else model.model_dump()

    def _auto_backend(self) -> str:
        """By what this machine can train with: the best backend of the last probe. Before there
        is one, by what is configured — whether that is *usable* is asked when the job is planned."""
        snapshot = self.capabilities.peek() if self.capabilities is not None else None
        if snapshot is not None and snapshot.rl_backends:
            return snapshot.rl_backends[0]
        if self.registry.get("mjlab").configured:
            return "gpu"
        if self.registry.get("mjrl").configured:
            return "cpu"
        return "auto"

    def _on_processor(self, model: RlTrainConfig, given: set[str]) -> dict[str, Any]:
        """A job on the processor, as far as it can be one: its own numbers where none were given,
        and none of what only mjlab's script has. What was asked for and cannot be had is refused
        here, the way a bad field is, so that it is read when the job is submitted, not after."""
        refused: list[dict[str, Any]] = [
            _refused(key, getattr(model, key), why) for key, why in MJLAB_ONLY.items() if key in given
        ]
        reserved = reserved_arg(model)
        if reserved:
            refused.append(_refused("extra_args", model.extra_args, reserved))
        unknown = self._unknown_task(model.task)
        if unknown:
            refused.append(_refused("task", model.task, unknown))
        if refused:
            raise ValidationError.from_exception_data("RlTrainConfig", refused)
        changes = {
            key: value
            for key, value in (
                ("num_envs", RL_CPU_NUM_ENVS),
                ("max_iterations", RL_CPU_MAX_ITERATIONS),
            )
            if key not in given
        }
        settled = model.model_copy(update=changes) if changes else model
        return settled.model_dump(exclude=set(MJLAB_ONLY))

    def _unknown_task(self, task: str) -> str | None:
        """Why `task` is not one mjrl-lab's checkout registers, as far as the last probe looked:
        None when it is one, or when nothing has looked yet."""
        snapshot = self.capabilities.peek() if self.capabilities is not None else None
        if snapshot is None:
            return None
        probed = snapshot.toolchains.get("mjrl")
        known = (probed.details.get("tasks") if probed else None) or []
        if known and task not in known:
            return f"mjrl-lab 的仓库里没有登记 {task}；有：{', '.join(known)}"
        return None

    async def plan(self, job_id: str, config: dict[str, Any], job_dir: Path) -> list[Stage]:
        cfg = RlTrainConfig.model_validate(config)
        if cfg.backend == "auto":
            raise PlanError(
                "没有配置强化学习的训练环境："
                "有 NVIDIA 显卡就配置 mjlab，没有就配置 mjrl-lab（它在 CPU 上训练）"
            )
        if cfg.backend not in self.backends:
            raise PlanError(f"未知的强化学习后端：{cfg.backend}")
        self._chosen[job_id] = cfg.backend
        stages = await self.backends[cfg.backend].plan(job_id, config, job_dir)
        return [replace(stage, name=f"{cfg.backend}:{stage.name}") for stage in stages]

    def create_state(self, config: dict[str, Any]) -> RlState:
        return RlState(
            inner={name: executor.create_state(config) for name, executor in self.backends.items()}
        )

    def parse_line(self, state: Any, stream: str, line: str, stage_name: str = "") -> Any:
        if not isinstance(state, RlState):
            return ()
        backend, name = split_stage(stage_name)
        if backend is None:
            return ()
        state.chosen = backend
        return self.backends[backend].parse_line(state.inner[backend], stream, line, name)

    async def poll(self, job_dir: Path, state: Any, stage_name: str = "") -> Any:
        if not isinstance(state, RlState):
            return ()
        backend, name = split_stage(stage_name)
        if backend is None:
            return ()
        state.chosen = backend
        return await self.backends[backend].poll(job_dir, state.inner[backend], name)

    async def finalize(
        self, job_dir: Path, config: dict[str, Any], state: Any, succeeded: bool
    ) -> dict[str, Any]:
        backend = state.chosen if isinstance(state, RlState) else None
        backend = backend or self._chosen.pop(job_dir.name, None)
        if backend is None or backend not in self.backends:
            return {}
        self._chosen.pop(job_dir.name, None)
        inner = state.inner[backend] if isinstance(state, RlState) else None
        found = await self.backends[backend].finalize(job_dir, config, inner, succeeded)
        return {**found, "backend": backend}


def _refused(field: str, value: Any, why: str) -> dict[str, Any]:
    """One entry of a pydantic ValidationError: the field, what was asked, and why not."""
    return {"type": "value_error", "loc": (field,), "input": value, "ctx": {"error": ValueError(why)}}
