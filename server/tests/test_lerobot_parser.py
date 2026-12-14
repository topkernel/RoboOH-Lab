"""LeRobot stdout parser, checked against lines produced by the real `MetricsTracker` class.

`fixtures/lerobot_metrics.log` was generated with lerobot 0.4.4's own MetricsTracker and
AverageMeter (batch 8, 50,000 frames, 250 episodes, log every 100 steps), so the formats under
test here are the real ones rather than hand-written lookalikes.
"""

from __future__ import annotations

from pathlib import Path

import pytest

from robooh_lab.metrics.lerobot_parser import LerobotParseState, parse_line, parse_number

FIXTURE = Path(__file__).parent / "fixtures" / "lerobot_metrics.log"


def lines() -> list[str]:
    return FIXTURE.read_text(encoding="utf-8").splitlines()


def metrics(events: list[dict]) -> dict[str, float]:
    return {e["data"]["name"]: e["data"]["value"] for e in events if e["type"] == "metric"}


def test_real_line_yields_the_five_metrics_with_canonical_names() -> None:
    state = LerobotParseState(log_freq=100)
    events = parse_line(state, lines()[0])
    assert metrics(events) == {
        "loss": 0.412,
        "grad_norm": 0.5,
        "lr": 0.5,
        "update_s": 0.5,
        "dataloading_s": 0.5,
    }
    assert all(e["data"]["step"] == 100 for e in events)


def test_exact_step_is_reconstructed_where_the_printed_one_is_lossy() -> None:
    state = LerobotParseState(log_freq=100)
    steps = []
    for line in lines():
        for event in parse_line(state, line):
            if event["type"] == "metric":
                steps.append(event["data"]["step"])
    # The tracker logs on every 100th step, so a real stream is contiguous: line n is step n*100.
    assert len(lines()) == 15
    assert steps[::5] == list(range(100, 1600, 100))
    # Steps 1000..1400 all print as "1K" (and 1500 already rounds to "2K"): only the
    # reconstruction tells them apart.
    assert [line.split()[2] for line in lines()[9:15]] == ["step:1K"] * 5 + ["step:2K"]
    assert state.last_step == 1500


def test_resumed_run_anchors_its_first_line_on_the_log_grid() -> None:
    state = LerobotParseState(log_freq=100)
    first = parse_line(
        state, "INFO - step:2K smpl:16K ep:80 epch:0.32 loss:0.1 grdn:0.1 lr:1.0e-04 updt_s:0.1 data_s:0.1"
    )
    second = parse_line(
        state, "INFO - step:2K smpl:16K ep:84 epch:0.32 loss:0.1 grdn:0.1 lr:1.0e-04 updt_s:0.1 data_s:0.1"
    )
    assert first[0]["data"]["step"] == 2000
    assert second[0]["data"]["step"] == 2100


def test_log_frequency_other_than_100() -> None:
    state = LerobotParseState(log_freq=50)
    parse_line(state, lines()[0])
    step = parse_line(state, lines()[1])[0]["data"]["step"]
    assert step == 150


def test_checkpoint_eval_and_end_events() -> None:
    state = LerobotParseState(log_freq=100)
    assert parse_line(state, "INFO - Checkpoint policy after step 5000") == [
        {"type": "checkpoint", "data": {"step": 5000}}
    ]
    assert state.checkpoints == [5000]
    assert parse_line(state, "INFO - Eval policy at step 20000")[0]["data"]["step"] == 20000
    assert parse_line(state, "INFO - End of training") == [
        {"type": "status", "data": {"detail": "end_of_training"}}
    ]


def test_traceback_is_flagged_for_the_executor_to_report() -> None:
    state = LerobotParseState(log_freq=100)
    parse_line(state, "Traceback (most recent call last):")
    assert state.saw_traceback


def test_ordinary_noise_produces_no_events() -> None:
    state = LerobotParseState(log_freq=100)
    for noise in ("INFO - Creating dataset", "step:1K", "smpl:8K ep:40", "", "loss:0.4"):
        assert parse_line(state, noise) == []


@pytest.mark.parametrize(
    ("text", "suffix", "expected"),
    [("1", "", 1.0), ("2", "K", 2000.0), ("3", "M", 3e6), ("1.5", "B", 1.5e9)],
)
def test_parse_number(text: str, suffix: str, expected: float) -> None:
    assert parse_number(text, suffix) == expected
