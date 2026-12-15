"""A stand-in executor that behaves like a training run without needing any toolchain.

It exists so the whole pipeline (queue, process lifecycle, metric parsing, SSE, checkpoints)
can be exercised and demonstrated on a machine with no GPU or training stack, and so the
automated tests can drive every job state transition for real.
"""

from __future__ import annotations

import sys
from collections.abc import Iterable
from pathlib import Path
from typing import Any

from .executor import Executor, Stage
from .models import DryRunConfig, JobKind, JobPhase

#: Prints LeRobot-shaped metric lines, with a loss that decays plus noise.
_SCRIPT = r"""
import math, random, sys, time

script, count = sys.argv[1], int(sys.argv[2])
if script == "no_output":
    time.sleep(float(sys.argv[3])); sys.exit(0)
stamp = time.strftime('%Y-%m-%d %H:%M:%S')
print(f"{stamp} - lerobot.scripts.lerobot_train - INFO - Start offline training", flush=True)
random.seed(0)
for i in range(1, count + 1):
    if script == "slow":
        time.sleep(float(sys.argv[3]))
    if script == "fail" and i == max(1, count // 2):
        print("Traceback (most recent call last):", flush=True)
        print("RuntimeError: simulated failure", flush=True)
        sys.exit(1)
    step = i * 100
    loss = 1.0 * math.exp(-step / 6000) + random.random() * 0.02
    k, m = ("K", 1e3) if step >= 1000 else ("", 1)
    print(
        f"{time.strftime('%Y-%m-%d %H:%M:%S,%f')[:-3]} - lerobot.scripts.lerobot_train - INFO - "
        f"step:{step / m:.0f}{k} smpl:{step * 8 / 1e3:.0f}K ep:{step * 8 / 250:.0f} "
        f"epch:{step * 8 / 50000:.2f} "
        f"loss:{loss:.3f} grdn:{0.9 * math.exp(-step / 9000):.3f} lr:1.0e-04 updt_s:0.088 data_s:0.004",
        flush=True,
    )
    if step % 1000 == 0:
        print(f"Checkpoint policy after step {step}", flush=True)
print("End of training", flush=True)
"""


class DryRunExecutor(Executor):
    kind = JobKind.dry_run

    @property
    def model(self) -> type[DryRunConfig]:
        return DryRunConfig

    def title(self, config: dict[str, Any]) -> str:
        return f"空跑演示 · {config.get('script', 'ok')}"

    def uses_gpu(self, config: dict[str, Any]) -> bool:
        return bool(config.get("gpu"))

    async def plan(self, job_id: str, config: dict[str, Any], job_dir: Path) -> list[Stage]:
        cfg = DryRunConfig.model_validate(config)
        delay = "0.25" if cfg.script == "slow" else "0"
        argv = [sys.executable, "-u", "-c", _SCRIPT, cfg.script, str(cfg.lines), delay]
        return [Stage(name="dry", phase=JobPhase.training, argv=argv, cwd=job_dir, label="dry-run", env={})]

    def create_state(self, config: dict[str, Any]) -> Any:
        from ..metrics.lerobot_parser import LerobotParseState

        return LerobotParseState(log_freq=100)

    def parse_line(
        self, state: Any, stream: str, line: str, stage_name: str = ""
    ) -> Iterable[dict[str, Any]]:
        from ..metrics.lerobot_parser import parse_line

        return parse_line(state, line)

    async def finalize(
        self, job_dir: Path, config: dict[str, Any], state: Any, succeeded: bool
    ) -> dict[str, Any]:
        return {"simulated": True}
