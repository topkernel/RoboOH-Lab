"""Parse what `lerobot-train` prints when W&B is off.

LeRobot 0.4.4 has no TensorBoard writer: with `--wandb.enable=false` the only metric outlet is
`logging.info(train_tracker)`, whose line looks like

    2026-12-14 13:00:00,123 - lerobot.scripts.lerobot_train - INFO - step:1K smpl:8K ep:80 epch:1.00
    loss:0.412 grdn:0.55 lr:1.0e-04 updt_s:0.088 data_s:0.004        (one line in reality; wrapped here)

The step goes through `format_big_number` (zero decimals plus a K/M suffix), so 1200 and 1400
both print as `1K`. It is therefore only a sanity check: the exact step is the first line's
snapped value plus the number of metric lines seen times `log_freq`, since the tracker logs on
every `log_freq`-th step without skipping.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field

#: Display name on the line -> canonical metric name.
NAME_MAP = {
    "loss": "loss",
    "grdn": "grad_norm",
    "lr": "lr",
    "updt_s": "update_s",
    "data_s": "dataloading_s",
}

_METRIC_HEAD = re.compile(r"\bstep:\d+(?:[KMBTQ])?\s+smpl:")
_EXCEPTION = re.compile(r"^\s*([A-Za-z_][\w.]*(?:Error|Exception|Interrupt))(?::\s*(.*))?$")
_TOKEN = re.compile(r"([a-z_]+):(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)([KMBTQ]?)(?=\s|$)")
_CHECKPOINT = re.compile(r"Checkpoint policy after step (\d+)")
_EVAL = re.compile(r"Eval policy at step (\d+)")

_UNIT = {"": 1, "K": 10**3, "M": 10**6, "B": 10**9, "T": 10**12, "Q": 10**15}


@dataclass
class LerobotParseState:
    log_freq: int
    metric_lines: int = 0
    anchor_step: int | None = None
    last_step: int | None = None
    checkpoints: list[int] = field(default_factory=list)
    saw_traceback: bool = False

    def as_dict(self) -> dict:
        return {
            "metric_lines": self.metric_lines,
            "anchor_step": self.anchor_step,
            "last_step": self.last_step,
            "checkpoints": list(self.checkpoints),
        }


def parse_number(value: str, suffix: str) -> float:
    return float(value) * _UNIT.get(suffix.upper(), 1)


def parse_line(state: LerobotParseState, line: str) -> list[dict]:
    """Zero or more events for one stdout line: {type, data}."""
    events: list[dict] = []
    if _METRIC_HEAD.search(line):
        tokens = {name: (value, suffix) for name, value, suffix in _TOKEN.findall(line)}
        if "step" in tokens and state.log_freq > 0:
            coarse = parse_number(*tokens["step"])
            if state.anchor_step is None:
                # A resumed run starts past zero; snap the first coarse reading to the log grid.
                state.anchor_step = int(round(coarse / state.log_freq)) * state.log_freq
            step = state.anchor_step + state.metric_lines * state.log_freq
            state.metric_lines += 1
            state.last_step = step
            for raw, canonical in NAME_MAP.items():
                if raw in tokens:
                    events.append(
                        {
                            "type": "metric",
                            "data": {
                                "step": step,
                                "name": canonical,
                                "value": float(tokens[raw][0]),
                            },
                        }
                    )
    match = _CHECKPOINT.search(line)
    if match:
        state.checkpoints.append(int(match.group(1)))
        events.append({"type": "checkpoint", "data": {"step": int(match.group(1))}})
    match = _EVAL.search(line)
    if match:
        events.append({"type": "status", "data": {"detail": "eval", "step": int(match.group(1))}})
    stripped = line.lstrip()
    if stripped.startswith("Traceback (most recent call last)"):
        state.saw_traceback = True
    elif state.saw_traceback and (match := _EXCEPTION.match(stripped)):
        # The last line of a traceback names the failure; that is the one worth showing.
        state.saw_traceback = False
        events.append(
            {
                "type": "error",
                "data": {
                    "detail": "exception",
                    "exception": match.group(1),
                    "message": (match.group(2) or "")[:500],
                },
            }
        )
    if "End of training" in line:
        events.append({"type": "status", "data": {"detail": "end_of_training"}})
    return events
