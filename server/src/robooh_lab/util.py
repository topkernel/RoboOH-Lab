"""Small shared helpers."""

from __future__ import annotations

import secrets
from datetime import UTC, datetime
from pathlib import Path


def new_id(prefix: str) -> str:
    """A short, collision-safe, sortable-enough id such as `job_3f9a1c2b7d4e`."""
    return f"{prefix}_{secrets.token_hex(6)}"


def utcnow() -> datetime:
    return datetime.now(UTC)


def utcnow_iso() -> str:
    return utcnow().isoformat(timespec="milliseconds")


def human_bytes(n: int | float | None) -> str:
    if n is None:
        return "—"
    value = float(n)
    for unit in ("B", "KB", "MB", "GB", "TB"):
        if value < 1024 or unit == "TB":
            return f"{value:.0f} {unit}" if unit == "B" else f"{value:.1f} {unit}"
        value /= 1024
    return f"{value:.1f} TB"


def human_duration(seconds: float | None) -> str:
    if seconds is None:
        return "—"
    seconds = int(seconds)
    if seconds < 60:
        return f"{seconds} 秒"
    minutes, sec = divmod(seconds, 60)
    if minutes < 60:
        return f"{minutes} 分 {sec} 秒"
    hours, minutes = divmod(minutes, 60)
    return f"{hours} 小时 {minutes} 分"


def is_within(path: Path, root: Path) -> bool:
    """True when `path` resolves inside `root` (guards file endpoints against traversal)."""
    try:
        path.resolve().relative_to(root.resolve())
    except ValueError:
        return False
    return True
