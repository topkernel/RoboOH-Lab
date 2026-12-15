"""A stand-in for mjrl-lab's `scripts/train.py`, used by test_mjrl_executor.py.

It is run the way the platform runs the real one — `python scripts/train.py --task …` from the
job's directory, in the toolchain's environment — and behaves, as far as the platform can see,
as the real one does (jobs/mjrl.py lists what was watched):

* it takes the real script's switches, spelled as it spells them, and refuses any other the way
  argparse does — exit code 2 — so a platform that passed mjlab's is stopped here as it would
  be there;
* it reads the checkout's `.env` for what the command line leaves out, an empty value counting
  as unset, as the real reader does;
* it logs under the working directory, in `logs/<model>/<task>/<timestamp>`, and prints the
  directory relative;
* it prints rsl_rl's lines, and writes TensorBoard event records that print nothing;
* it saves a checkpoint at the start, every fifty iterations and at the end, and at each save
  writes again the one ONNX export, named after the run.

The event records come from test_tfrecord's encoder, which the fake toolchain puts on the path
as if it were a package of its environment. `STAND_IN_PAUSE` (seconds an iteration) is the fake
environment's too: it is how a test keeps the run going long enough to be cancelled.
"""

from __future__ import annotations

import argparse
import os
import sys
import time
from collections.abc import Callable
from pathlib import Path

STAMP = "2026-12-14_21-13-20"
SAVE_EVERY = 50
KNOWN = ("jumper.tripod",)


def build_parser(default: Callable[[str], str | None]) -> argparse.ArgumentParser:
    """The real script's switches, in its spellings; what the command line leaves out comes from
    the environment, as it does there."""
    parser = argparse.ArgumentParser(prog="train.py")
    parser.add_argument("--task", default=default("MJRL_TASK"))
    parser.add_argument("--model", default=None)
    parser.add_argument("--scene", default=None)
    parser.add_argument(
        "--backend", choices=("auto", "warp", "native"), default=default("MJRL_BACKEND") or "auto"
    )
    parser.add_argument("--device", default=default("MJRL_DEVICE") or "auto")
    parser.add_argument("--num_envs", type=int, default=int(default("MJRL_NUM_ENVS") or 4096))
    parser.add_argument("--cpu_threads", type=int, default=int(default("MJRL_CPU_THREADS") or 0))
    parser.add_argument("--headless", action="store_true")
    parser.add_argument(
        "--tensorboard",
        action=argparse.BooleanOptionalAction,
        default=(default("MJRL_TENSORBOARD") or "on").lower() in ("on", "true", "yes", "1"),
    )
    parser.add_argument("--logger", choices=("tensorboard", "wandb"), default="tensorboard")
    parser.add_argument("--max-iterations", type=int, default=None)
    parser.add_argument("--resume", action="store_true")
    parser.add_argument("--checkpoint", default=None)
    return parser


def read_dotenv(repo: Path) -> None:
    """`.env`, then `.env.local`, each filling `os.environ` only where nothing is set."""
    for name in (".env", ".env.local"):
        path = repo / name
        if not path.is_file():
            continue
        for raw in path.read_text(encoding="utf-8").splitlines():
            line = raw.strip().removeprefix("export ")
            if line and not line.startswith("#") and "=" in line:
                key, _, value = line.partition("=")
                os.environ.setdefault(key.strip(), value.strip().strip("\"'"))


def main() -> int:
    repo = Path(__file__).resolve().parents[1]  # the script lives in <checkout>/scripts
    read_dotenv(repo)

    def env_default(key: str) -> str | None:
        """As the real reader takes it: an empty string counts as unset."""
        return os.environ.get(key, "").strip() or None

    args = build_parser(env_default).parse_args()  # an unknown switch: usage on stderr, exit 2
    if not args.task:
        print("error: --task is required (or MJRL_TASK in .env)", file=sys.stderr)
        return 2
    body = args.task.split(".")[0]
    model = env_default("MJRL_MODEL") or str(repo / "assets" / body / f"{body}.xml")
    scene = env_default("MJRL_SCENE")
    threads = args.cpu_threads or min(os.cpu_count() or 1, 8, args.num_envs)
    print(f"[mjrl] backend={args.backend} device={args.device} num_envs={args.num_envs} threads={threads}")
    print(f"[mjrl] task={args.task} model={model}")
    if args.backend == "native" and args.num_envs != 64:
        print(
            f"[mjrl] warning: num_envs={args.num_envs} differs from this backend's default of 64. "
            "PPO's effective batch size changes with it and the hyper-parameters need re-tuning -- "
            "changing backend is not the same as changing machine and reproducing the same policy."
        )
    if scene:
        print(f"[mjrl] scene={scene} (changes the look)")
    if args.tensorboard:
        print("[mjrl] tensorboard: serving this run on port 6006")
    run = Path("logs") / Path(model).stem / args.task / STAMP
    run.mkdir(parents=True)
    print(f"[mjrl] log directory {run}")
    if args.task not in KNOWN:
        (run / "model_0.pt").write_bytes(b"pt")
        print(f"error: no task is registered as {args.task!r}", file=sys.stderr)
        return 2

    from test_tfrecord import event_bytes, record

    count = args.max_iterations if args.max_iterations is not None else 300
    pause = float(os.environ.get("STAND_IN_PAUSE") or 0)

    def save(iteration: int) -> None:
        (run / f"model_{iteration}.pt").write_bytes(b"pt")
        # One export for the whole run, written again at every save.
        (run / f"{STAMP}.onnx").write_bytes(b"onnx")

    # At the first iteration, every fifty, and at the last: the real run of 1500 left model_0,
    # model_50 … model_1450 and model_1499.
    with open(run / "events.out.tfevents.1", "wb") as events:
        for iteration in range(count):
            print(f"Learning iteration {iteration}/{count}")
            print(f"Mean reward: {iteration * 0.5:.2f}")
            reward = ("Episode_Reward/track_linear_velocity", iteration * 0.25)
            events.write(record(event_bytes(iteration, time.time(), [reward])))
            events.flush()
            if iteration % SAVE_EVERY == 0 or iteration + 1 == count:
                save(iteration)
            if pause:
                time.sleep(pause)
    return 0


if __name__ == "__main__":
    sys.exit(main())
