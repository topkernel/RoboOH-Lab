"""The per-toolchain probes, on toolchains whose python answers what it is told to."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from robooh_lab.platform.probes import list_mjrl_tasks, probe_mjrl
from robooh_lab.process import RunResult
from robooh_lab.settings import ToolchainSettings
from robooh_lab.toolchains import Location


class Probed:
    """A toolchain whose python answers whatever it is told to."""

    def __init__(self, repo: Path | None, answer: dict[str, Any] | None, located: bool = True) -> None:
        self.settings = ToolchainSettings(kind="conda", name="jumper", project=repo)
        self.answer = answer
        self.located = located
        self.asked: list[str] = []

    async def locate(self) -> Location:
        if self.located:
            return Location(ok=True, root=Path("/env"))
        return Location(ok=False, reason="不在")

    async def run(self, argv: list[str], **_: Any) -> RunResult:
        self.asked.append(argv[0])
        if self.answer is None:
            return RunResult(returncode=1, stdout="", stderr="boom", started=True)
        return RunResult(returncode=0, stdout="ROBOOH_PROBE " + json.dumps(self.answer) + "\n", started=True)


async def test_the_probe_asks_the_checkout_and_wants_a_task_table_mujoco_and_torch(tmp_path: Path) -> None:
    good = {
        "mjrl": "0.0.1",
        "tasks": ["jumper.tripod"],
        "mujoco": "3.11.0",
        "torch": "2.15.0+cpu",
        "cpu_count": 32,
        "error": None,
    }
    ready = await probe_mjrl(Probed(tmp_path, good))  # type: ignore[arg-type]
    assert ready.available and ready.version == "0.0.1"
    assert ready.details == {**good, "cpu_ready": True, "repo": str(tmp_path)}
    incomplete = await probe_mjrl(Probed(tmp_path, {**good, "torch": None, "error": "缺 torch"}))  # type: ignore[arg-type]
    assert not incomplete.available and incomplete.reason == "缺 torch" and incomplete.fix
    dead = await probe_mjrl(Probed(tmp_path, None))  # type: ignore[arg-type]
    assert not dead.available and "退出码 1" in dead.reason
    missing = await probe_mjrl(Probed(None, good))  # type: ignore[arg-type]
    assert not missing.available and "仓库" in missing.reason
    away = Probed(tmp_path, good, located=False)
    unlocated = await probe_mjrl(away)  # type: ignore[arg-type]
    assert unlocated.reason == "不在" and away.asked == []
    listed = await list_mjrl_tasks(Probed(tmp_path, good))  # type: ignore[arg-type]
    assert listed.available and listed.tasks == ["jumper.tripod"]
    empty = await list_mjrl_tasks(Probed(tmp_path, {**good, "tasks": []}))  # type: ignore[arg-type]
    assert not empty.available and empty.reason
