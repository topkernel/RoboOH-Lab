/**
 * Preset plans: what the bench's "dialogue command" runs until a planner makes plans up
 * (design §5.13). Each is an instruction and the tool calls that carry it out, written with the
 * scene's own numbers — the same waypoints as its demonstration, in the world frame the tools
 * take. The calls go to the Sim Host one at a time, and what it says back is shown as it comes.
 *
 * A plan made by hand is not an agent's, and the page says so.
 */

import { CUBE_GOAL, FOLD_BASES, HOME, HOME_PITCH, PANEL, REACH, SWOOP, TABLE } from '../sim-host/scripts'
import type { ToolResult } from './simClient'

export interface PlannerContext {
  call(name: string, args?: Record<string, unknown>): Promise<ToolResult>
  /** The plan says what it is about to do, for the timeline. */
  say(text: string): void
}

export interface Preset {
  instruction: string
  /** The scenes it makes sense in. */
  scenes: string[]
  /** What it does, in a sentence. */
  summary: string
  run(context: PlannerContext): Promise<void>
}

const RAD = Math.PI / 180

/** A pinch point's pose in the world: metres, and degrees for the tilt and the bearing. */
const at = (x: number, y: number, z: number, pitch: number, bearing: number): number[] => [
  x,
  y,
  z,
  0,
  pitch * RAD,
  bearing * RAD,
]

/** Where the things the scene shows the policy lie, by name. */
function objects(result: ToolResult): Record<string, number[]> {
  return (result.state.objects ?? {}) as Record<string, number[]>
}

/** How the episode stands once a call is over, as the plan needs to know it. */
function endedBy(result: ToolResult): string | null {
  return result.feedback.stop_reason === 'native_end' ? ((result.state.terminated_by as string | null) ?? null) : null
}

/** The pinched end of one side's outer panel, carried round a half circle over its crease. */
function carry(side: 1 | -1, angle: number): number[] {
  const along = PANEL / 2 + REACH * Math.cos(angle)
  const height = TABLE + 0.006 + REACH * Math.sin(angle) + (0.014 * (1 - Math.cos(angle))) / 2
  const pitch = height < TABLE + 0.03 ? 90 : height < TABLE + 0.06 ? 80 : 70
  return at(side * along, 0, height, pitch, side > 0 ? 180 : 0)
}

const fold: Preset = {
  instruction: '把这件 T 恤叠好',
  scenes: ['arm101_fold'],
  summary: '右臂把毛巾的右端翻过中缝，左臂再把左端翻上去，三折',
  async run({ call, say }) {
    const home = (arm: 'left' | 'right'): number[] => {
      const { x, yaw } = FOLD_BASES[arm]
      return at(x + (arm === 'left' ? HOME[0] : -HOME[0]), HOME[1], HOME[2], HOME_PITCH, yaw / RAD)
    }
    const move = (targets: { arm: 'left' | 'right'; pose: number[]; gripper?: number }[]) =>
      call('move', { targets, max_steps: 8 })
    say('两条臂回到初始姿态')
    await move([{ arm: 'left', pose: home('left') }, { arm: 'right', pose: home('right') }])
    // Above the end each arm takes, in its own frame: 15.4 cm ahead, 7 cm over the table.
    const over = (arm: 'left' | 'right'): number[] => {
      const { x, yaw } = FOLD_BASES[arm]
      return at(x + (arm === 'left' ? 0.154 : -0.154), 0, TABLE + 0.07, 75, yaw / RAD)
    }
    say('右臂伸到毛巾右端的上方，下到桌边')
    await move([{ arm: 'right', pose: over('right') }])
    for (const angle of [0.9, 0.45, 0]) await move([{ arm: 'right', pose: carry(1, angle) }])
    say('合上夹爪，捏住毛巾的右端')
    await move([{ arm: 'right', pose: carry(1, 0), gripper: 0 }])
    say('把右端翻过中缝，放到中间那片上')
    for (const angle of [0.5, 1.0, 1.57, 2.1, 2.6, 3.0]) await move([{ arm: 'right', pose: carry(1, angle), gripper: 0 }])
    say('松开，右臂让开')
    await move([{ arm: 'right', pose: carry(1, 3.0), gripper: 0.9 }])
    await move([{ arm: 'right', pose: at(FOLD_BASES.right.x - 0.286, 0, TABLE + 0.1, HOME_PITCH, 180) }])
    say('换左臂：伸到毛巾左端的上方，下到桌边')
    await move([{ arm: 'left', pose: over('left') }])
    for (const angle of [0.9, 0.45, 0]) await move([{ arm: 'left', pose: carry(-1, angle) }])
    say('合上夹爪，捏住毛巾的左端')
    await move([{ arm: 'left', pose: carry(-1, 0), gripper: 0 }])
    say('把左端翻上去，盖在刚才折过来的那片上')
    for (const angle of [0.5, 1.0, 1.57, 2.1, 2.6, 3.0]) await move([{ arm: 'left', pose: carry(-1, angle), gripper: 0 }])
    say('松开左臂')
    const last = await move([{ arm: 'left', pose: carry(-1, 3.0), gripper: 0.9 }])
    const done = endedBy(last) === 'folded'
    await call('finish', {
      status: done ? 'success' : 'failure',
      summary: done ? '两条折线都翻过了半圈并已松开' : '毛巾没有按预期折好',
    })
  },
}

const pick: Preset = {
  instruction: '把方块放进目标区',
  scenes: ['arm101_pick'],
  summary: '张开夹爪，下到方块上夹住，抬起来，送到绿色目标区放下',
  async run({ call, say }) {
    say('先看一眼：方块在哪儿')
    const cube = objects(await call('hold', { steps: 1 })).cube
    if (!cube) throw new Error('这个场景里没有方块')
    const [x, y] = [cube[0] ?? 0, cube[1] ?? 0]
    const move = (pose: number[], gripper?: number) =>
      call('move', {
        targets: [{ arm: 'arm', pose, ...(gripper === undefined ? {} : { gripper }) }],
        max_steps: 10,
      })
    const over = (px: number, py: number, rise: number, pitch: number) =>
      at(px, py, TABLE + 0.022 + rise, pitch, Math.atan2(py, px) / RAD)
    say('回到初始姿态')
    await move(at(HOME[0], HOME[1], HOME[2], HOME_PITCH, 0))
    say('张开夹爪，移到方块上方')
    await move(over(x, y, 0.1 - 0.022, HOME_PITCH), 0.9)
    say('下到方块上')
    for (const [rise, pitch] of SWOOP.slice().reverse()) await move(over(x, y, rise, pitch))
    say('合上夹爪')
    await move(over(x, y, 0, 90), 0)
    say('抬起来')
    for (const [rise, pitch] of SWOOP) await move(over(x, y, rise, pitch), 0)
    say('送到目标区上方')
    await move(over(CUBE_GOAL[0], CUBE_GOAL[1], 0.1 - 0.022, HOME_PITCH), 0)
    say('放下')
    for (const [rise, pitch] of SWOOP.slice().reverse()) await move(over(CUBE_GOAL[0], CUBE_GOAL[1], rise, pitch), 0)
    say('松开夹爪')
    const last = await move(over(CUBE_GOAL[0], CUBE_GOAL[1], 0, 90), 0.9)
    const done = endedBy(last) === 'placed'
    await call('finish', {
      status: done ? 'success' : 'failure',
      summary: done ? '方块落在目标区里，夹爪已松开' : '方块没有放进目标区',
    })
  },
}

const balance: Preset = {
  instruction: '让它自己稳住五秒',
  scenes: ['cartpole'],
  summary: '什么都不做，看平衡控制器能不能把杆子稳住五秒',
  async run({ call, say }) {
    say('不发任何指令，走 25 步（一步 0.2 秒）')
    const last = await call('hold', { steps: 25 })
    const fell = endedBy(last) !== null
    await call('finish', {
      status: fell ? 'failure' : 'success',
      summary: fell ? '杆子倒了' : '五秒里杆子一直立着',
    })
  },
}

/** The plans there are, for the bench to match an instruction against. */
export const presets: Preset[] = [balance, pick, fold]
