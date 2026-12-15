"""What the machine and this run are: `/api/system/info` and `/api/overview`."""

from __future__ import annotations

import time
from collections import Counter
from datetime import UTC, datetime
from typing import Any

from fastapi import APIRouter, Depends

from .. import __version__
from .deps import Lab, lab_of

router = APIRouter()


@router.get("/api/system/info")
def info(lab: Lab = Depends(lab_of)) -> dict[str, Any]:
    jobs = lab.jobs.list()
    return {
        "version": __version__,
        "data_dir": str(lab.settings.data_dir),
        "started_at": datetime.fromtimestamp(lab.started_at, UTC).isoformat(timespec="seconds"),
        "uptime_s": round(time.time() - lab.started_at, 1),
        "jobs": {"total": len(jobs), "active": sum(job.is_active for job in jobs)},
        "scenes": lab.sim.summary(),
    }


@router.get("/api/overview")
async def overview(lab: Lab = Depends(lab_of)) -> dict[str, Any]:
    """Counts and the latest activity, for the page someone opens the Lab on."""
    jobs = lab.jobs.list()
    checkpoints = await lab.checkpoints.list()
    capabilities = await lab.capabilities.get()
    return {
        "scenes": lab.sim.summary(),
        "jobs": {
            "total": len(jobs),
            "active": sum(job.is_active for job in jobs),
            "by_paradigm": dict(Counter(job.paradigm for job in jobs)),
        },
        "checkpoints": len(checkpoints),
        "recent_jobs": jobs[:8],
        "capabilities": {
            name: getattr(capabilities, name)
            for name in (
                "training_enabled",
                "training_reason",
                "collect_sim_supported",
                "eval_browser_supported",
                "ros_bridge_supported",
                "rua_supported",
            )
        },
    }
