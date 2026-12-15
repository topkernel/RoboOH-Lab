"""The HTTP routes (design §6). One module per area; `router` is all of them.

Every route gets the assembled services from `deps.lab_of`, so that none of them builds
anything of its own. An error is always `{error, reason, [fix]}` (`errors.py`).
"""

from fastapi import APIRouter

from . import capabilities, errors, jobs, sim, system

router = APIRouter()
for module in (system, capabilities, jobs, sim):
    router.include_router(module.router)

__all__ = ["errors", "router"]
