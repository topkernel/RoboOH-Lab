"""What this machine can do (design §5.4)."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from ..platform.capabilities import Capabilities
from .deps import Lab, lab_of

router = APIRouter()


@router.get("/api/capabilities")
async def capabilities(lab: Lab = Depends(lab_of)) -> Capabilities:
    # The first answer runs every probe; the ones after that come from the cache until it ages out.
    return await lab.capabilities.get()


@router.post("/api/capabilities/refresh")
async def refresh(lab: Lab = Depends(lab_of)) -> Capabilities:
    return await lab.capabilities.refresh()
