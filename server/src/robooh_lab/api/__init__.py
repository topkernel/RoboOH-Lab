"""The HTTP routes (design §6). One module per area; `router` is all of them.

Every route gets the assembled services from `deps.lab_of`, so that none of them builds
anything of its own. An error is always `{error, reason, [fix]}` (`errors.py`).
"""

from fastapi import APIRouter

from . import capabilities, checkpoints, errors, jobs, pending, sim, system

router = APIRouter()
for module in (system, capabilities, jobs, checkpoints, sim):
    router.include_router(module.router)
# Last: it answers for every `/api/...` path the modules before it did not.
router.include_router(pending.router)

#: `errors` too: the app installs its handlers before it includes the routes (app.py).
__all__ = ["errors", "router"]
