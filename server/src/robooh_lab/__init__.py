"""RoboOH-Lab local backend.

The backend is deliberately light on dependencies: it never imports torch, mujoco,
lerobot or mjlab. Those toolchains are version-locked against each other (see
docs/REVIEW-v4.0.md R10) and are only ever reached as subprocesses through the
environment registry in `toolchains.py`.
"""

__version__ = "0.1.0"
