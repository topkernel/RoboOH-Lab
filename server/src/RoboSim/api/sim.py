"""Scene bundles (design §5.9): which there are, and the scenes they hold."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends

from ..sim.models import RoboSimBuild
from .deps import Lab, lab_of

router = APIRouter()


@router.get("/api/sim/builds")
def builds(lab: Lab = Depends(lab_of)) -> dict[str, list[RoboSimBuild]]:
    return {"builds": lab.sim.list_builds()}


@router.get("/api/sim/scenes")
def scenes(lab: Lab = Depends(lab_of)) -> dict[str, list[dict[str, Any]]]:
    return {"scenes": lab.sim.scenes()}


@router.get("/api/sim/endpoints")
def endpoints(_: Lab = Depends(lab_of)) -> dict[str, list[dict[str, Any]]]:
    """The simulation hosts connected over `/ws/sim`. There is no such channel yet, so none."""
    return {"endpoints": []}
