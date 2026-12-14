"""The RL scene the Lab ships when the machine can build it.

The scenes in builtin.py are written here, down to their policies. This one is different: a
policy that was really trained, in a task that really exists — `jumper.tripod`, the tripod gait
of the Jumper hexapod, trained with PPO in mjrl-lab (the `jumper` repository, whose native
backend trains on a CPU). Building it takes that repository, its environment and a trained
policy; every checkpoint save exports the ONNX it needs.

The command imports one:

    python -m robooh_lab.sim.showcase --policy <run>/2026-01-01_12-00-00.onnx

and `pnpm sim:builtins` then serves it with the other scenes. Where the repository and its
environment are comes from the `mjrl` toolchain (settings `toolchains.mjrl`: a conda environment
and `project` pointing at the checkout), or from `--python` and `--repo`.
"""

from __future__ import annotations

import argparse
import asyncio
import sys
from collections.abc import Sequence
from pathlib import Path
from typing import Any

from .models import ControlBinding, SceneMeta
from .service import SimError, SimService
from .task_build import TaskImport, task_body

#: The tripod gait's speeds, as the task's play config samples them: what a held key asks for.
FORWARD = 0.5
TURN = 0.75

JUMPER = task_body("jumper")

CONTROLS: list[ControlBinding] = [
    ControlBinding(key="ArrowUp", label="前进", command="twist:lin_vel_x", value=FORWARD),
    ControlBinding(key="KeyW", label="前进", command="twist:lin_vel_x", value=FORWARD),
    ControlBinding(key="ArrowDown", label="后退", command="twist:lin_vel_x", value=-FORWARD),
    ControlBinding(key="KeyS", label="后退", command="twist:lin_vel_x", value=-FORWARD),
    ControlBinding(key="ArrowLeft", label="左转", command="twist:ang_vel_z", value=TURN),
    ControlBinding(key="KeyA", label="左转", command="twist:ang_vel_z", value=TURN),
    ControlBinding(key="ArrowRight", label="右转", command="twist:ang_vel_z", value=-TURN),
    ControlBinding(key="KeyD", label="右转", command="twist:ang_vel_z", value=-TURN),
    ControlBinding(key="KeyQ", label="向左平移", command="twist:lin_vel_y", value=FORWARD),
    ControlBinding(key="KeyE", label="向右平移", command="twist:lin_vel_y", value=-FORWARD),
    ControlBinding(
        key="KeyC",
        label="接管速度指令 / 交还给随机采样",
        command="twist:enabled",
        toggle={"values": [1.0, 0.0]},
    ),
]

DESCRIPTION = (
    "跳跳是一台 22 自由度的螃蟹机器人，策略只驱动其中 20 个关节，两只夹爪不归它管。"
    "这个策略是用强化学习（PPO）练出来的：每 0.02 秒看一次自己的姿态、关节、上一拍的动作和速度指令，"
    "输出 20 个关节的目标位置，交给 PD 控制器执行。它要做的是跟上速度指令，并且别摔倒。"
)
RESET = {
    "summary": (
        "每一回合：落点在场中央半米见方内随机、朝向随机，关节从默认站姿出发；"
        "速度指令每 3–8 秒重新抽一次（前后 ±0.5 米/秒、平移 ±0.5 米/秒、转向 ±0.75 弧度/秒）。"
        "足底摩擦 0.5–1.5、编码器偏置 ±0.015 弧度、重心偏移 ±2.5 厘米在加载时抽一次，回合之间不变。"
    )
}
TERMINATIONS = {"time_out": "时间到", "fell_over": "摔倒（身体倾斜超过 50°）"}


def jumper_tripod(*, python: str | None, repo: Path | None, policy: Path | None, **told: Any) -> TaskImport:
    """The scene to build. `told` says where the policy came from: `step`, `iterations`,
    `num_envs` — kept beside the policy for the page to show."""
    step = told.get("step")
    return TaskImport(
        build_id="showcase_jumper_tripod",
        name="跳跳 · 三足步态",
        description="一台真的训练过的强化学习策略：跳跳的三足步态，在 CPU 上用 PPO 练出来。",
        task="jumper.tripod",
        repo=repo,
        policy=policy,
        python=python,
        policy_name=f"PPO · 第 {step} 次迭代" if step else "PPO",
        policy_summary=_summary(told),
        policy_source={key: value for key, value in told.items() if value is not None},
        scene=SceneMeta(
            id="",
            name="",
            description=DESCRIPTION,
            category="RL 运控",
            robot=JUMPER["name"],
            controls=list(CONTROLS),
            reset=RESET,
            terminations=dict(TERMINATIONS),
            classification={"lessons": [], "paradigms": ["rl"], "body": JUMPER},
        ),
    )


def _summary(told: dict[str, Any]) -> str:
    """A line on what trained it. The numbers are chips beside it, so they stay out of the sentence."""
    bits = ["用 PPO（rsl_rl）在 mjrl-lab 里训练出来的速度跟踪策略"]
    if told.get("device"):
        bits.append(f"跑在 {told['device']} 上")
    return "，".join(bits) + "。"


SHOWCASES = {"jumper_tripod": jumper_tripod}


async def defaults() -> tuple[str | None, Path | None]:
    """The `mjrl` toolchain's interpreter and checkout, where it is configured."""
    from ..settings import Settings
    from ..toolchains import CondaToolchain, ToolchainSettings

    configured = Settings().toolchains.get("mjrl") or ToolchainSettings()
    repo = configured.project.expanduser() if configured.project else None
    if configured.kind != "conda":
        return None, repo
    toolchain = CondaToolchain("mjrl", configured)
    await toolchain.locate()
    return toolchain.python(), repo


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="python -m robooh_lab.sim.showcase", description="Import a trained RL policy as a scene bundle."
    )
    parser.add_argument("scene", nargs="?", default="jumper_tripod", choices=sorted(SHOWCASES))
    parser.add_argument("--policy", type=Path, required=True, help="训练时随检查点导出的 ONNX 文件")
    parser.add_argument("--python", help="任务所在环境的 python（默认取 toolchains.mjrl）")
    parser.add_argument(
        "--repo", type=Path, help="mjrl-lab 仓库的根目录（默认取 toolchains.mjrl 的 project）"
    )
    parser.add_argument("--step", type=int, help="策略是第几次迭代的检查点")
    parser.add_argument("--iterations", type=int, help="训练一共跑了多少次迭代")
    parser.add_argument("--num-envs", type=int, help="训练时每次迭代的并行环境数")
    parser.add_argument("--device", help="训练用的设备，如 cpu")
    args = parser.parse_args(argv)

    async def run() -> Any:
        from ..settings import Settings

        python, repo = await defaults()
        request = SHOWCASES[args.scene](
            python=args.python or python,
            repo=args.repo or repo,
            policy=args.policy.expanduser(),
            step=args.step,
            iterations=args.iterations,
            num_envs=args.num_envs,
            device=args.device,
        )
        return await SimService(Settings()).import_task(request)

    try:
        build = asyncio.run(run())
    except SimError as exc:
        print(f"没能构建：{exc.reason}", file=sys.stderr)
        return 1
    print(f"已构建 {build.id}：{', '.join(scene.name for scene in build.scenes)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
