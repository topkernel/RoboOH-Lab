"""The HTTP service over an assembled backend: the FastAPI app, and where it starts from.

`create_app()` takes an assembled `Lab` (design §5.1; see lab.py) — or assembles one from the
settings — puts the routes on top of it and hands it to them as `request.app.state.lab`. The
scene bundles are served at the base path their manifests are written for, `/sim/<build_id>/`.
"""

from __future__ import annotations

import asyncio
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from . import __version__, api
from .lab import Lab, assemble
from .settings import Settings


def create_app(settings: Settings | None = None, *, lab: Lab | None = None) -> FastAPI:
    """The HTTP service over an assembled `Lab` (assembled from `settings` when none is given)."""
    lab = lab or assemble(settings or Settings())

    @asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncIterator[None]:
        await lab.jobs.load()
        lab.sim.ensure_builtins()
        # Every page asks what the machine can do, and the first answer runs each toolchain's
        # probe; it is started here so that the first request does not have to wait for it.
        probing = asyncio.create_task(lab.capabilities.get())
        yield
        probing.cancel()
        await lab.jobs.shutdown()

    app = FastAPI(
        title="RoboOH-Lab",
        version=__version__,
        lifespan=lifespan,
        description="本地后端。契约见 docs/DESIGN.md §6。",
    )
    app.state.lab = lab
    api.errors.install(app)
    app.include_router(api.router)
    # The scene bundles, at the base path their manifests are built for (`/sim/<build_id>/`).
    lab.sim.builds_dir.mkdir(parents=True, exist_ok=True)
    app.mount("/sim", StaticFiles(directory=lab.sim.builds_dir), name="sim")
    return app
