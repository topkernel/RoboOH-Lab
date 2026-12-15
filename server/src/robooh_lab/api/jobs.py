"""Jobs (design §5.5, §5.7): submit, list, watch, cancel, delete — and what there is to submit.

The work is the job manager's; this is the contract over it. An error is `{error, reason, [fix]}`:
`403` when the capability declaration says this machine cannot, `422` for a config that does not
validate (in the config's own words), `404`, `409`.
"""

from __future__ import annotations

from collections.abc import AsyncIterator
from typing import Any

from fastapi import APIRouter, Depends, Query
from fastapi.responses import FileResponse, Response, StreamingResponse
from pydantic import BaseModel, Field

from ..events import SSE_HEADERS, SSE_HEARTBEAT, sse_frame
from ..jobs.executor import Executor
from ..jobs.manager import GATE_OF_KIND
from ..jobs.models import Job, JobKind, JobStatus
from ..platform.probes import TaskList, list_mjlab_tasks, list_mjrl_tasks
from .deps import Lab, lab_of

router = APIRouter()


class SubmitRequest(BaseModel):
    paradigm: str = Field(description='"vla" / "rl" 训练，"sim" 回放场景包，或作业种类的名字，如 "dry_run"')
    config: dict[str, Any] = Field(default_factory=dict)
    #: Submit although the capability declaration says this machine cannot, for when the probe
    #: is wrong. The job then fails at planning if it really cannot.
    force: bool = False


def described(executor: Executor) -> dict[str, Any]:
    """One kind of job for a form: what gates it, what its config looks like, what it defaults to."""
    model = executor.model
    out: dict[str, Any] = {
        "paradigm": executor.paradigm,
        "gate": GATE_OF_KIND.get(executor.kind, (None, None))[0],
        "config": model.model_json_schema(),
        # Built unvalidated: a field that has no default is one the form must fill in.
        "defaults": model.model_construct().model_dump(),
    }
    by_backend = getattr(executor, "defaults", None)
    if callable(by_backend):
        out["defaults_by_backend"] = by_backend()
    return out


@router.post("/api/jobs", status_code=202)
async def submit(request: SubmitRequest, lab: Lab = Depends(lab_of)) -> Job:
    return await lab.jobs.submit(lab.jobs.executor_for(request.paradigm), request.config, force=request.force)


@router.get("/api/jobs")
def list_jobs(
    status: JobStatus | None = None,
    kind: JobKind | None = None,
    lab: Lab = Depends(lab_of),
) -> dict[str, list[Job]]:
    return {"jobs": lab.jobs.list(status and status.value, kind and kind.value)}


# Before `/api/jobs/{job_id}`: "schema" is a word of the path, not an id.
@router.get("/api/jobs/schema")
def schema(lab: Lab = Depends(lab_of)) -> dict[str, Any]:
    return {"kinds": {executor.kind.value: described(executor) for executor in lab.jobs.registered()}}


@router.get("/api/training/tasks")
async def training_tasks(lab: Lab = Depends(lab_of)) -> dict[str, Any]:
    """The tasks each way of training reinforcement learning knows, as the last probe found them.
    A toolchain that is not usable says why instead."""
    capabilities = await lab.capabilities.get()
    out: dict[str, Any] = {}
    for backend, name, lister in (("gpu", "mjlab", list_mjlab_tasks), ("cpu", "mjrl", list_mjrl_tasks)):
        probed = capabilities.toolchains.get(name)
        if probed is None or not probed.available:
            out[backend] = TaskList(reason=probed.reason if probed else "还没有探测").model_dump()
        elif probed.details.get("tasks"):
            out[backend] = TaskList(available=True, tasks=list(probed.details["tasks"])).model_dump()
        else:
            out[backend] = (await lister(lab.registry.get(name))).model_dump()
    return {"backends": out}


@router.get("/api/jobs/{job_id}")
def get_job(job_id: str, lab: Lab = Depends(lab_of)) -> Job:
    return lab.jobs.get(job_id)


@router.get("/api/jobs/{job_id}/stream")
async def stream(
    job_id: str, after: int = Query(default=0, ge=0), lab: Lab = Depends(lab_of)
) -> StreamingResponse:
    """The job's events as SSE, replayed from `after` and then live (design D9)."""
    subscription = lab.jobs.log(job_id).subscribe(after=after)

    async def frames() -> AsyncIterator[str]:
        try:
            async for event in subscription.events():
                yield SSE_HEARTBEAT if event is None else sse_frame(event)
        finally:
            # The client went away, or the log closed a subscriber that fell too far behind.
            subscription.close()

    return StreamingResponse(frames(), media_type="text/event-stream", headers=SSE_HEADERS)


@router.get("/api/jobs/{job_id}/metrics")
def metrics(
    job_id: str,
    after_step: int | None = None,
    limit: int = Query(default=50_000, ge=1, le=500_000),
    lab: Lab = Depends(lab_of),
) -> dict[str, Any]:
    return lab.jobs.metrics_snapshot(job_id, after_step, limit)


@router.get("/api/jobs/{job_id}/logs")
def logs(
    job_id: str,
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=500, ge=1, le=4000),
    lab: Lab = Depends(lab_of),
) -> dict[str, Any]:
    return lab.jobs.lines(job_id, offset, limit)


@router.get("/api/jobs/{job_id}/media")
def media(job_id: str, lab: Lab = Depends(lab_of)) -> dict[str, list[dict[str, Any]]]:
    return {"media": lab.jobs.media(job_id)}


@router.get("/api/jobs/{job_id}/media/{name:path}")
def media_file(job_id: str, name: str, lab: Lab = Depends(lab_of)) -> FileResponse:
    return FileResponse(lab.jobs.media_path(job_id, name))


@router.post("/api/jobs/{job_id}/cancel")
async def cancel(job_id: str, lab: Lab = Depends(lab_of)) -> Job:
    return await lab.jobs.cancel(job_id)


@router.delete("/api/jobs/{job_id}", status_code=204)
async def delete(job_id: str, purge: bool = False, lab: Lab = Depends(lab_of)) -> Response:
    await lab.jobs.delete(job_id, purge)
    return Response(status_code=204)
