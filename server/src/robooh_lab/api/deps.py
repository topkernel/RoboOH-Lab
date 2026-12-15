"""What every route starts from: the assembled services."""

from __future__ import annotations

from fastapi import Request

from ..lab import Lab


def lab_of(request: Request) -> Lab:
    return request.app.state.lab
