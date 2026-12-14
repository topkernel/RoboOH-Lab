"""Subprocess helpers shared by the environment registry and the job system."""

from __future__ import annotations

import asyncio
import os
import signal
import sys
from dataclasses import dataclass, field
from pathlib import Path

from .settings import IS_WINDOWS

#: Upper bound on bytes captured from a short-lived probe's output.
MAX_CAPTURE = 1 << 20


@dataclass
class RunResult:
    returncode: int | None
    stdout: str = ""
    stderr: str = ""
    argv: list[str] = field(default_factory=list)
    timed_out: bool = False
    started: bool = False
    error: str | None = None


def spawn_kwargs() -> dict:
    """Start the child in its own process group so a cancel can take the whole tree down."""
    if IS_WINDOWS:
        return {"creationflags": getattr(__import__("subprocess"), "CREATE_NEW_PROCESS_GROUP", 0)}
    return {"start_new_session": True}


async def kill_tree(proc: asyncio.subprocess.Process, grace_s: float) -> None:
    """SIGTERM the process group, then SIGKILL what is still alive after `grace_s`."""
    if proc.returncode is not None:
        return
    if IS_WINDOWS:
        killer = await asyncio.create_subprocess_exec(
            "taskkill",
            "/PID",
            str(proc.pid),
            "/T",
            "/F",
            stdout=asyncio.subprocess.DEVNULL,
            stderr=asyncio.subprocess.DEVNULL,
        )
        await killer.wait()
    else:
        try:
            os.killpg(os.getpgid(proc.pid), signal.SIGTERM)
        except (ProcessLookupError, PermissionError):
            proc.terminate()
    try:
        await asyncio.wait_for(proc.wait(), timeout=grace_s)
        return
    except TimeoutError:
        pass
    if IS_WINDOWS:
        return
    try:
        os.killpg(os.getpgid(proc.pid), signal.SIGKILL)
    except (ProcessLookupError, PermissionError):
        proc.kill()
    try:
        await asyncio.wait_for(proc.wait(), timeout=5)
    except TimeoutError:
        pass


def _truncate(raw: bytes) -> str:
    return raw[:MAX_CAPTURE].decode("utf-8", errors="replace")


async def run_capture(
    argv: list[str],
    *,
    timeout: float,
    cwd: Path | None = None,
    env: dict[str, str] | None = None,
) -> RunResult:
    """Run a short-lived command to completion, capturing bounded output.

    Never raises on non-zero exit or timeout: the caller decides how to report it.
    """
    result = RunResult(returncode=None, argv=list(argv))
    try:
        proc = await asyncio.create_subprocess_exec(
            *argv,
            cwd=str(cwd) if cwd else None,
            env=env,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
            **spawn_kwargs(),
        )
    except (FileNotFoundError, PermissionError, OSError, ValueError) as exc:
        result.error = f"无法启动 {argv[0]}: {exc}"
        return result
    result.started = True
    try:
        out, err = await asyncio.wait_for(proc.communicate(), timeout=timeout)
        result.returncode = proc.returncode
        result.stdout, result.stderr = _truncate(out), _truncate(err)
    except TimeoutError:
        result.timed_out = True
        await kill_tree(proc, grace_s=2.0)
        result.returncode = proc.returncode
    return result


#: Variables that describe the *backend's* own Python environment. Left in place they make
#: tools launched from here believe they run inside the backend's venv.
LEAKED_KEYS = ("VIRTUAL_ENV", "PYTHONHOME", "PYTHONSTARTUP", "UV_ENV_FILE")


def env_with(base: dict[str, str] | None, overrides: dict[str, str]) -> dict[str, str]:
    """A child environment: the backend's own, plus overrides; a value of None removes a key."""
    env = dict(os.environ if base is None else base)
    for key in LEAKED_KEYS:
        env.pop(key, None)
    for key, value in overrides.items():
        if value is None:
            env.pop(key, None)
        else:
            env[key] = str(value)
    return env


def path_entries(env: dict[str, str]) -> list[str]:
    return [p for p in env.get("PATH", "").split(os.pathsep) if p]


def prepend_path(env: dict[str, str], dirs: list[Path]) -> dict[str, str]:
    joined = os.pathsep.join(str(d) for d in dirs if d)
    env["PATH"] = f"{joined}{os.pathsep}{env['PATH']}" if env.get("PATH") else joined
    return env


def executable_name(name: str) -> str:
    return name if not IS_WINDOWS or name.lower().endswith((".exe", ".bat", ".cmd")) else f"{name}.exe"


def search_dirs(dirs: list[Path], name: str) -> Path | None:
    for directory in dirs:
        for candidate in (directory / name, directory / executable_name(name)):
            if candidate.is_file() and os.access(candidate, os.X_OK if not IS_WINDOWS else os.F_OK):
                return candidate
    return None


def python_executable(env_root: Path) -> Path | None:
    if IS_WINDOWS:
        return env_root / "python.exe"
    exe = env_root / "bin" / "python"
    return exe.with_name("python.exe") if sys.platform == "win32" else exe
