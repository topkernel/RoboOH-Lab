"""Checkpoints across jobs (design §5.8): what was saved, and whether it can be replayed."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, Response
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from ..checkpoints import Checkpoint
from ..jobs.manager import JobError
from . import errors
from .deps import Lab, lab_of

router = APIRouter()


@router.get("/api/checkpoints")
async def list_checkpoints(lab: Lab = Depends(lab_of)) -> dict[str, list[Checkpoint]]:
    return {"checkpoints": await lab.checkpoints.list()}


class ReplayBuildRequest(BaseModel):
    #: What is built besides the checkpoint itself; `sim_build`'s config without `checkpoint_id`.
    task: str | None = None
    repo: str | None = None
    classification: dict[str, Any] | None = None
    project_name: str = "RoboOH-Lab"
    toolchain: str | None = None


@router.post("/api/checkpoints/{checkpoint_id}/replay-build", status_code=202)
async def replay_build(
    checkpoint_id: str, request: ReplayBuildRequest, lab: Lab = Depends(lab_of)
) -> Response:
    """A `sim_build` job that turns the checkpoint into a scene bundle — when it can be.

    A checkpoint that cannot says why before anything is queued: a VLA's with the list of what
    stands in the way (`501`), any other with its reason (`409`).
    """
    checkpoint = await lab.checkpoints.get(checkpoint_id)
    replay = checkpoint.replay
    if replay.get("supported"):
        config = {"checkpoint_id": checkpoint_id, **request.model_dump()}
        return await lab.jobs.submit(lab.jobs.executor_for("sim"), config)
    reason = str(replay.get("reason") or "这个检查点不能回放")
    if checkpoint.paradigm == "vla":
        body = errors.body("replay_not_supported", reason)
        return JSONResponse(status_code=501, content={**body, "blockers": replay.get("blockers", [])})
    raise JobError("replay_not_supported", reason, 409)
