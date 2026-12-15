"""The parts of the contract that are designed and not built (design D8: said so, not pretended).

Included last, and left out of the interface's own description: it answers for any `/api/...`
path the routes before it did not.
"""

from __future__ import annotations

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

from ..jobs.manager import JobError
from . import errors

router = APIRouter()

#: Area → what is not built yet, in a sentence.
NOT_YET = {
    "datasets": "数据集（采集台的落盘、解读、转 LeRobot 格式）",
    "evaluations": "评测（浏览器里跑 N 回合的统计、失败归因）",
    "rua": "RUA 的编排（对话会话、工具调用的时间线）",
    "ros-bridge": "ROS 2 桥接",
    "wma": "世界动作模型（WMA）",
    "remote": "远程训练",
}


@router.api_route(
    "/api/{area:path}", methods=["GET", "POST", "PUT", "PATCH", "DELETE"], include_in_schema=False
)
def not_yet(request: Request, area: str) -> JSONResponse:
    path = f"/api/{area}"
    head = area.split("/", 1)[0]
    if head in NOT_YET:
        return errors.not_implemented(NOT_YET[head])
    # This route takes every method on every `/api/...` path, so the framework's own 405 never
    # comes for a path that is one: the same answer is made here.
    taken = errors.taken_on(request.app, path) - {request.method}
    if taken:
        return errors.method_not_allowed(request.method, path, taken)
    raise JobError("not_found", f"没有这个接口：{path}", 404)
