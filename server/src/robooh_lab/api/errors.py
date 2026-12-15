"""Errors as the contract has them: `{error: <code>, reason: <可读原因>, [fix]: <修复提示>}`."""

from __future__ import annotations

import re

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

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


def taken_on(app: FastAPI, path: str) -> set[str]:
    """The methods the interface's routes take on this path, read off the interface's own
    description (`/openapi.json`) — the routes themselves are stored differently from one
    Starlette version to the next, this is not."""
    methods: set[str] = set()
    for template, operations in app.openapi()["paths"].items():
        shape = re.sub(r"\{[^/}]+:path\}", ".+", template)
        shape = re.sub(r"\{[^/}]+\}", "[^/]+", shape)
        if re.fullmatch(shape, path):
            methods.update(method.upper() for method in operations)  # described in lower case
    return methods - {"HEAD"}


def method_not_allowed(method: str, path: str, taken: set[str]) -> JSONResponse:
    """`405`, with the methods taken on this path in the `Allow` header as well as in words."""
    order = sorted(taken)
    return JSONResponse(
        status_code=405,
        content=body("method_not_allowed", f"{path} 不接受 {method}；接受：{'、'.join(order)}"),
        headers={"Allow": ", ".join(order)},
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

    @app.exception_handler(HTTPException)
    async def refused(request: Request, exc: HTTPException) -> JSONResponse:
        """What the framework refuses by itself — an address no route has, a method a route does
        not take — said the way every other error is."""
        path = request.url.path
        if exc.status_code == 404:
            return JSONResponse(status_code=404, content=body("not_found", f"没有这个地址：{path}"))
        if exc.status_code == 405:
            # The framework names the methods of the route it stopped at (`/docs`, say); what the
            # description says is asked only when it named none.
            named = (exc.headers or {}).get("Allow", "")
            taken = {method.strip() for method in named.split(",")} - {"HEAD"}
            return method_not_allowed(request.method, path, taken or taken_on(request.app, path))
        return JSONResponse(
            status_code=exc.status_code, content=body(f"http_{exc.status_code}", str(exc.detail))
        )
