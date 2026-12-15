"""Errors as the contract has them: `{error: <code>, reason: <可读原因>, [fix]: <修复提示>}`."""

from __future__ import annotations

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from ..jobs.manager import JobError, format_validation_error
from ..sim.service import SimError


def body(code: str, reason: str, fix: str | None = None) -> dict[str, str]:
    out: dict[str, str] = {"error": code, "reason": reason}
    if fix:
        out["fix"] = fix
    return out


def not_implemented(what: str) -> JSONResponse:
    """A route the design has and the code does not yet: said so, not pretended (design D8)."""
    return JSONResponse(
        status_code=501,
        content=body("not_implemented", f"这一块还没做：{what}", "见 README 的「现在能做什么」"),
    )


def install(app: FastAPI) -> None:
    @app.exception_handler(JobError)
    async def job_error(_: Request, exc: JobError) -> JSONResponse:
        return JSONResponse(status_code=exc.status_code, content=exc.body())

    @app.exception_handler(SimError)
    async def sim_error(_: Request, exc: SimError) -> JSONResponse:
        return JSONResponse(status_code=exc.status_code, content=body(exc.code, exc.reason))

    @app.exception_handler(RequestValidationError)
    async def invalid_request(_: Request, exc: RequestValidationError) -> JSONResponse:
        return JSONResponse(
            status_code=422,
            content=body("invalid_request", format_validation_error(exc)),
        )
