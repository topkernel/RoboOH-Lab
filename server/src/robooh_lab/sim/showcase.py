"""The RL scene the Lab ships when the machine can build it.

The scenes in builtin.py are written here, down to their policies. This one is different: a
policy that was really trained, in a task that really exists — `jumper.tripod`, the tripod gait
of the Jumper crab robot, trained with PPO in mjrl-lab (the `jumper` repository, whose native
backend trains on a CPU). Building it takes that repository, its environment and a trained
policy; every checkpoint save exports the ONNX it needs.

The command imports one:

    python -m robooh_lab.sim.showcase --policy <run>/2026-01-01_12-00-00.onnx --step 9498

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
    "输出 20 个关节的目标位置。目标位置不直接变成力：舵机的规律——PD 算出的力矩，再按实测的力矩—转速曲线"
    "限幅——原样放进了场景包，浏览器按训练时的方式驱动每一个关节，每一拍走 4 个 0.005 秒的物理步。"
    "它要做的是跟上速度指令，并且别摔倒；一回合 20 秒，和训练时一样。"
)

#: The run whose policy this scene ships with, and what that policy was seen doing
#: (2026-12-14: in the page, and in the run's own curves). A policy from any other run has no
#: such record, and the page says so rather than repeating this of it.
SEEN = {"num_envs": 64, "step": 9498}
HOW_IT_DOES = (
    "练到这一步，它站得很稳：一回合 20 秒不摔，没有指令时也不动。但它跟不上速度指令："
    "按住前进，它几乎原地不动。这不是回放的问题，是训练的问题——这个任务是对着 4096 个并行环境调的，"
    "而这一次只用了 64 个，也就是没有 NVIDIA 显卡的机器上 CPU 后端跑得动的规模。"
)
UNRECORDED = "这个策略的表现没有记录在案：按住方向键，看它跟不跟得上速度指令。"
#: What the task's configs say (read on 2026-12-14): training and `play` agree on all of it but
#: the last sentence.
RESET = {
    "summary": (
        "每一回合：落点在场中央半米见方内随机、离地 1–5 厘米、朝向随机，关节从默认站姿静止出发。"
        "速度指令每 3–8 秒重新抽一次：先抽一个速度（前后 ±0.5 米/秒、平移 ±0.5 米/秒、转向 ±0.75 弧度/秒），"
        "有三成机会改成「朝抽到的朝向转」，另有两成机会改成「站着不动」。"
    ),
    "note": (
        "足底摩擦 0.5–1.5、编码器偏置 ±0.015 弧度、重心偏移（前后、左右 ±2.5 厘米，上下 ±3 厘米），"
        "训练时每台机器人各抽一次；回放用的那一次抽的值写在场景包里，回合之间不变。"
        "训练时还会隔一阵推机器人一把，回放时不推——任务的 play 配置本来就这样。"
    ),
}
TERMINATIONS = {"time_out": "时间到", "fell_over": "摔倒（身体倾斜超过 50°）"}


def jumper_tripod(*, python: str | None, repo: Path | None, policy: Path | None, **told: Any) -> TaskImport:
    """The scene to build. `told` says where the policy came from: `step`, `iterations`,
    `num_envs` — kept beside the policy for the page to show, and matched against `SEEN` for
    what may be said of how it does."""
    step = told.get("step")
    recorded = bool(told) and all(told.get(key) == value for key, value in SEEN.items())
    return TaskImport(
        build_id="showcase_jumper_tripod",
        name="跳跳 · 三足步态",
        description="跳跳的三足步态任务，带着一个真的训练过的策略：在 CPU 上用 PPO 练出来的。",
        task="jumper.tripod",
        repo=repo,
        policy=policy,
        python=python,
        policy_name=f"PPO · 迭代 {step}" if step else "PPO",
        policy_summary=_summary(told),
        policy_source={key: value for key, value in told.items() if value is not None},
        scene=SceneMeta(
            id="",
            name="",
            description=DESCRIPTION + (HOW_IT_DOES if recorded else UNRECORDED),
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
    parser.add_argument("--step", type=int, help="策略是哪一次迭代的检查点（model_<step>.pt 的那个数）")
    parser.add_argument(
        "--iterations", type=int, help="训练一共跑了多少次迭代（续训会重跑接上的那一次，说不准就别给）"
    )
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
    # What the Builder and the task said while building: for whoever is importing to read.
    for note in build.source.get("notes") or ():
        print(f"构建时的提醒：{note}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
