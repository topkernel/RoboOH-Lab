"""`robooh-lab`: start the local service, or ask an assembled backend something from a shell.

    robooh-lab serve              # the HTTP service on the configured host and port
    robooh-lab capabilities       # probe this machine and print what it can do
    robooh-lab tasks              # which reinforcement-learning tasks each backend knows
    robooh-lab jobs               # the jobs on record

The configuration is `robooh.toml` at the repository's root (or `ROBOOH_LAB_CONFIG`), with
environment variables above it (`ROBOOH_LAB__SERVER__PORT=8001`).
"""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
from collections.abc import Sequence
from typing import Any

from .app import create_app
from .lab import assemble
from .platform import list_mjlab_tasks, list_mjrl_tasks
from .settings import Settings


def serve(args: argparse.Namespace) -> int:
    import uvicorn

    settings = Settings()
    host, port = args.host or settings.server.host, args.port or settings.server.port
    shown = "localhost" if host in ("0.0.0.0", "::") else host
    print(f"RoboOH-Lab 后端：http://{shown}:{port}    接口说明：http://{shown}:{port}/docs", flush=True)
    if args.reload:
        uvicorn.run("robooh_lab.app:create_app", factory=True, host=host, port=port, reload=True)
    else:
        uvicorn.run(create_app(settings), host=host, port=port)
    return 0


async def _capabilities() -> dict[str, Any]:
    return (await assemble(Settings()).capabilities.refresh()).model_dump()


async def _tasks() -> dict[str, Any]:
    lab = assemble(Settings())
    capabilities = await lab.capabilities.get()
    out: dict[str, Any] = {}
    for backend, name, lister in (("gpu", "mjlab", list_mjlab_tasks), ("cpu", "mjrl", list_mjrl_tasks)):
        probed = capabilities.toolchains.get(name)
        listed = (
            await lister(lab.registry.get(name))
            if probed is not None and probed.available
            else {"available": False, "tasks": [], "reason": probed.reason if probed else "还没有探测"}
        )
        out[backend] = listed.model_dump() if hasattr(listed, "model_dump") else listed
    return out


async def _jobs() -> list[dict[str, Any]]:
    lab = assemble(Settings())
    return [
        {
            "id": job.id,
            "kind": job.kind.value,
            "status": job.status.value,
            "phase": job.phase.value,
            "title": job.title,
        }
        for job in await lab.jobs.load()
    ]


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="robooh-lab", description="RoboOH-Lab 的本地后端")
    commands = parser.add_subparsers(dest="command", required=True)
    served = commands.add_parser("serve", help="启动本地后端（HTTP）")
    served.add_argument("--host", help="监听地址（默认取配置）")
    served.add_argument("--port", type=int, help="端口（默认取配置）")
    served.add_argument("--reload", action="store_true", help="改了后端代码就自动重启（开发用）")
    commands.add_parser("capabilities", help="探测这台机器能做什么，打印能力声明")
    commands.add_parser("tasks", help="各后端认识的强化学习任务")
    commands.add_parser("jobs", help="记录在案的作业")
    args = parser.parse_args(argv)
    if args.command == "serve":
        return serve(args)
    answer = {"capabilities": _capabilities, "tasks": _tasks, "jobs": _jobs}[args.command]
    json.dump(asyncio.run(answer()), sys.stdout, ensure_ascii=False, indent=2, default=str)
    print()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
