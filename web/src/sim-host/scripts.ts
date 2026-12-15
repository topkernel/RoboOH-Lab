/**
 * What the arm scenes' demonstrations do, step by step, and the runner that plays them.
 *
 * A script is a generator: it moves an arm or its gripper, then `yield`s how many seconds of
 * simulation to let pass before its next move. Each is the browser's second writing of what the
 * backend rehearses with real MuJoCo (`server/tests/test_arm_scenes.py`) — the same waypoints
 * and the same pauses, with the scene's own numbers — so that what is seen here is what was
 * checked there. A scene asks for one by name in its `RoboSim.json`: `"demo": {"script": "pick_cube"}`.
 */

import type { Vec3 } from './spatial'

/** What a script may do to one arm. */
export interface ScriptArm {
  /**
   * Aim the pinch point at `local`, in the arm's base frame — x ahead, y left, z up, in metres —
   * with the tool pitched so many degrees down.
   */
  aim(local: readonly [number, number, number], pitch: number): void
  /** Where a point of the world lies in the arm's base frame. */
  toBase(world: Vec3): Vec3
  /** Where a body is, in the arm's base frame; `null` if the model has no such body. */
  body(name: string): Vec3 | null
  /** The gripper's opening: 0 closed, 1 open. */
  grip(opening: number): void
}

type Step = Generator<number>

/** `yield n` lets n seconds of simulation pass before the next move. */
export type Script = (arms: Record<string, ScriptArm>) => Step

// -- the scenes' numbers, as the backend defines them in sim/so101.py ---------------------------------

/** The table top in an arm's base frame: the base stands 28 cm above it. */
export const TABLE = -0.28
export const HOME: readonly [number, number, number] = [0.22, 0.0, -0.16]
export const HOME_PITCH = 60
/**
 * The way down to, and up from, a grasp: how high the pinch point is above it, and the tool's
 * pitch there. The wrist allows the tool to be vertical only within 2 cm of the table, so it
 * tilts as it rises.
 */
export const SWOOP: readonly (readonly [number, number])[] = [
  [0, 90],
  [0.016, 80],
  [0.046, 70],
  [0.078, 60],
]
/** Where the cube is put down. */
export const CUBE_GOAL: readonly [number, number] = [0.21, 0.11]

/** One of the towel's three panels, along x. */
export const PANEL = 0.08
/** From a crease to where an end of the towel is pinched. */
export const REACH = PANEL - 0.014
/**
 * Where the two arms of the fold scene stand in the world: so far apart along x, each facing
 * the other. As the backend mounts them (`Arm(...)` in `tests/test_arm_scenes.py`).
 */
export const FOLD_BASES = {
  left: { x: -0.26, yaw: 0 },
  right: { x: 0.26, yaw: Math.PI },
} as const

// -- the tasks --------------------------------------------------------------------------------------

/** Down to a grasp at (x, y), or up from one, the way over the wrist's limits that `SWOOP` lists. */
function* swoop(arm: ScriptArm, x: number, y: number, up: boolean): Step {
  for (const [rise, pitch] of up ? SWOOP : SWOOP.slice().reverse()) {
    // 2.2 cm above the table is where the pinch point is as the jaws close on a cube lying flat.
    arm.aim([x, y, TABLE + 0.022 + rise], pitch)
    yield rise < 0.08 ? 1.3 : 1.6
  }
}

/** One arm takes the cube wherever the episode put it and sets it down in the goal. */
export const pick_cube: Script = function* ({ arm }) {
  if (!arm) throw new Error('抓取演示需要一条名为 arm 的机械臂')
  arm.aim(HOME, HOME_PITCH)
  yield 1.0
  const cube = arm.body('cube')
  if (!cube) throw new Error('抓取演示：模型里没有刚体「cube」')
  const [x, y] = cube
  arm.aim([x, y, TABLE + 0.1], HOME_PITCH)
  yield 2.0
  yield* swoop(arm, x, y, false)
  arm.grip(0)
  yield 0.8
  yield* swoop(arm, x, y, true)
  arm.aim([CUBE_GOAL[0], CUBE_GOAL[1], TABLE + 0.1], HOME_PITCH)
  yield 2.4
  yield* swoop(arm, CUBE_GOAL[0], CUBE_GOAL[1], false)
  arm.grip(0.9)
  yield 0.8
  yield* swoop(arm, CUBE_GOAL[0], CUBE_GOAL[1], true)
  arm.aim(HOME, HOME_PITCH)
}

/**
 * The pinched end of one side's outer panel, carried round a half circle over its crease
 * towards the middle of the table.
 */
function* carry(arm: ScriptArm, side: 1 | -1, angles: readonly number[]): Step {
  for (const angle of angles) {
    const along = PANEL / 2 + REACH * Math.cos(angle)
    const height = TABLE + 0.006 + REACH * Math.sin(angle) + (0.014 * (1 - Math.cos(angle))) / 2
    const pitch = height < TABLE + 0.03 ? 90 : height < TABLE + 0.06 ? 80 : 70
    arm.aim(arm.toBase([side * along, 0, height]), pitch)
    yield 1.5
  }
}

/**
 * The towel's ends are taken in turn over their creases: the right third onto the middle, the
 * left third on top of that.
 */
export const fold_towel: Script = function* ({ left, right }) {
  if (!left || !right) throw new Error('叠毛巾演示需要两条机械臂，名为 left 与 right')
  const approach = [0.9, 0.45, 0]
  const foldOver = [0.5, 1.0, 1.57, 2.1, 2.6, 3.0]

  left.aim(HOME, HOME_PITCH)
  right.aim(HOME, HOME_PITCH)
  yield 1.0
  // Above the end each arm will take, in its own base frame.
  right.aim([0.154, 0, TABLE + 0.07], 75)
  yield 2.2
  yield* carry(right, 1, approach)
  right.grip(0)
  yield 0.8
  yield* carry(right, 1, foldOver)
  right.grip(0.9)
  yield 1.2
  // Back out of the way while the other arm takes its end.
  right.aim([0.286, 0, TABLE + 0.1], HOME_PITCH)
  yield 1.8
  left.aim([0.154, 0, TABLE + 0.07], 75)
  yield 2.4
  yield* carry(left, -1, approach)
  left.grip(0)
  yield 0.8
  yield* carry(left, -1, foldOver)
  left.grip(0.9)
  yield 1.2
}

/** The scripts a scene may ask for by name. */
export const scripts: Record<string, Script> = { pick_cube, fold_towel }

// -- the runner -------------------------------------------------------------------------------------

/**
 * Plays one script against the simulation's clock, and starts it over at every episode: an
 * episode that ends resets the scene, and the task is shown again from the beginning.
 */
export class ScriptRunner {
  private steps: Iterator<number> | null = null
  /** Simulation time at which the script's next move is due. */
  private due = 0

  constructor(
    private readonly script: Script,
    private readonly arms: Record<string, ScriptArm>,
    private readonly clock: () => number,
  ) {
    this.restart()
  }

  restart(): void {
    this.steps = this.script(this.arms)
    this.due = this.clock()
  }

  /** Makes every move whose time has come. */
  advance(): void {
    while (this.steps && this.clock() >= this.due) {
      const next = this.steps.next()
      if (next.done) {
        this.steps = null
        break
      }
      // Each pause counts from the time its move was due, so a late frame does not shorten it,
      // and from no earlier than now, so a late move still gets its whole pause.
      this.due = Math.max(this.due, this.clock()) + next.value
    }
  }
}
