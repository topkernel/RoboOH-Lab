/**
 * `RoboSim_ik` — an arm's command: "put the pinch point there, with the tool pitched so" — and
 * the grasp that comes with closing the jaws beside something.
 *
 * It follows mjswan's command-term protocol, read from its 0.14.0 `core/command/types.ts` and
 * `CommandManager.ts`: `new (termName, config, context)`; `getCommand()` is the vector the action
 * term reads; `getUiConfig().inputs` is what a page may set; `setValue` returns what was stored;
 * `reset()` at an episode's start, after the reset events moved the joints; `update(dt)` once at
 * the end of every control step. Its context carries the MuJoCo module and the live model and
 * data directly.
 *
 * The control law is the one the backend's tests rehearse with real MuJoCo
 * (`server/tests/arm_control.py`): the commanded point walks towards its goal at a fixed speed,
 * four damped-least-squares iterations turn it into joint targets, with the joints centred in
 * their ranges wherever the reach leaves room to choose. Targets are given in the arm's own base
 * frame — x ahead, y left, z up, the tool's pitch in degrees, 90 straight down — and carried into
 * the world through the base body's pose. The tool tilts in the vertical plane through the base
 * and the goal: a wrist that only flexes cannot keep tilting one fixed way while the hand goes to
 * the side, and falls centimetres short of all that is off its axis if asked to.
 */

import { findJoint, findNamed, requireNamed, strings, type Indexable, type MjData, type MjModel, type MujocoModule } from './plugins'
import {
  add,
  at,
  column0,
  cross,
  dot,
  multiply,
  norm,
  quaternion,
  relativeRotation,
  rotate,
  scale,
  solve,
  triple,
  sub,
  transpose,
  unrotate,
  vec3,
  type Vec3,
} from './spatial'

type Records = Record<string, unknown>

interface Grasp {
  name: string
  body: number
  /** Where the jaws take the body, in its frame. */
  point: Vec3
  radius: number
  kind: 'weld' | 'connect'
  equality: number
}

export interface Pose {
  /** The pinch point, in the world. */
  point: Vec3
  /** The direction the tool points: a unit vector in the world. */
  axis: Vec3
}

/** The arm as it stands, read out in plain numbers for the internals panel. */
export interface ArmSnapshot {
  joints: string[]
  /** The joint positions the solver has reached, which are what the servos are told to hold. */
  target: number[]
  /** Where the joints actually are. */
  actual: number[]
  low: number[]
  high: number[]
  /** What the four inputs are set to, in the base frame: x, y, z in metres, the pitch in degrees. */
  command: number[]
  goal: Pose
  pose: Pose
  /** The pinch point's distance from its goal in metres, the tool direction's in radians. */
  error: { point: number; axis: number }
  /** The gripper's opening as a fraction of its travel, 0 closed. */
  opening: number
  held: string | null
}

const DEG = Math.PI / 180

const AXES = ['x', 'y', 'z', 'pitch'] as const
type Axis = (typeof AXES)[number]

/** How much a radian of tool direction weighs against a metre of position, as in the rehearsal. */
const ORIENTATION = 0.25
/**
 * The most a direction error counts for, in radians. A tilt the arm cannot have where the hand was
 * put would otherwise pull the hand off that place — asked 12 cm up with the tool pitched 60°, it
 * rose 20 and lay the tool flat — so past this it is asked for, not insisted on.
 */
const TURN_CAP = 0.3
/** The damping of the least squares, and the most a joint may move in one iteration. */
const DAMPING = 0.03
const STEP_LIMIT = 0.25
const EPSILON = 1e-5
/** The goal is shown plain while the hand is further than this from it, faint once it is there. */
const MARK_BEYOND_M = 0.005
const MARK_BEYOND_RAD = 0.05
/** Half the length of the capsule that stands for the tool at the goal, as the scene defines it. */
const TOOL_HALF = 0.035
/** Where a marker is put when it is not to be seen: far below the floor. */
const PARKED: Vec3 = [0, 0, -50]

/** A pair of markers — a bead and a capsule — as bodies of the model. */
interface Markers {
  bead: number
  tool: number
}
/** The jaw's angle, in radians, below which it counts as closed on something, and above which as open. */
const CLOSED_BELOW = 0.2
const OPEN_ABOVE = 0.9

/** Every `RoboSim_ik` term by the command group it answers to: how a script or a tool reads an arm. */
export const ikTerms = new Map<string, IkCommand>()

/**
 *   { "name": "RoboSim_ik", "site": "pinch", "joints": [...five...], "gripper_joint": "gripper",
 *     "base": "base", "home": [x, y, z, pitch], "speed": 0.15,
 *     "grasp": { "cube": { "point": [0, 0, 0], "radius": 0.04, "kind": "weld" } },
 *     "ui": { "inputs": [sliders x, y, z, pitch] } }
 *
 * `getCommand()` is as many joint targets as there are `joints`, in their order, which an action
 * term of type `joint_position_command` writes to the servos. Closing the jaw beside a
 * graspable body switches on the constraint the backend put between the jaws and that body —
 * a weld, which carries a rigid thing, or a connect, which holds one point of a cloth and lets
 * it turn — and opening it switches the constraint off.
 */
export class IkCommand {
  private readonly model: MjModel
  private readonly data: MjData
  private readonly mujoco: MujocoModule
  private readonly scratch: MjData
  private readonly jacp: Float64Array
  private readonly jacr: Float64Array
  private readonly jacobianWorks: boolean
  private readonly addresses: number[]
  private readonly dofs: number[]
  private readonly low: number[]
  private readonly high: number[]
  private readonly site: number
  private readonly base: number
  private readonly jaws: number
  private readonly gripper: number
  /** What shows the goal: the faint pair, for a goal the hand is on, and the amber pair for one it is not. */
  private readonly markers: Markers[] | null
  /** The jointed link the markers hang under; their pose is written relative to it. */
  private readonly link: number
  private readonly grasps: Grasp[]
  private readonly inputs: Records[]
  private readonly sliders = new Map<Axis, { min: number; max: number; value: number }>()
  private readonly home: number[]
  private readonly speed: number
  private readonly closedBelow: number
  private readonly openAbove: number
  private readonly outputs: Float32Array
  private readonly names: string[]
  /** The joints the solver has reached, as distinct from where the servos have taken the arm. */
  private q: number[]
  private point: Vec3
  private holding: string | null = null
  private stale = true
  private lastTime = 0

  constructor(
    readonly name: string,
    config: Records,
    context: { mujoco?: MujocoModule | null; mjModel?: MjModel | null; mjData?: MjData | null },
  ) {
    const model = context.mjModel
    if (!model || !context.mjData || !context.mujoco) throw new Error('RoboSim_ik：构造时拿不到 MuJoCo 模型或模块')
    this.model = model
    this.data = context.mjData
    this.mujoco = context.mujoco
    this.scratch = new context.mujoco.MjData(model)
    this.jacp = new Float64Array(3 * model.nv)
    this.jacr = new Float64Array(3 * model.nv)

    const joints = strings(config.joints)
    const indices = joints.map((joint) => findJoint(model, joint))
    if (indices.length === 0 || indices.some((index) => index < 0)) {
      throw new Error(`RoboSim_ik：模型里没有这些关节：${joints.join('、')}`)
    }
    this.addresses = indices.map((index) => model.jnt_qposadr[index] ?? 0)
    this.dofs = indices.map((index) => model.jnt_dofadr[index] ?? 0)
    this.low = indices.map((index) => at(model.jnt_range, 2 * index))
    this.high = indices.map((index) => at(model.jnt_range, 2 * index + 1))
    this.site = requireNamed(model, model.name_siteadr, model.nsite, config.site, '站点')
    this.base = requireNamed(model, model.name_bodyadr, model.nbody, config.base, '刚体')
    const prefix = String(config.gripper_joint).slice(0, -'gripper'.length)
    this.gripper = findJoint(model, String(config.gripper_joint))
    if (this.gripper < 0) throw new Error(`RoboSim_ik：模型里没有关节「${String(config.gripper_joint)}」`)
    this.jaws = requireNamed(model, model.name_bodyadr, model.nbody, `${prefix}gripper`, '刚体')
    this.markers = this.findMarkers(prefix)
    this.link = this.markers ? (this.model.body_parentid[this.markers[0]?.bead ?? 0] ?? 0) : -1
    this.speed = Number(config.speed) > 0 ? Number(config.speed) : 0.1
    this.closedBelow = config.gripper_closed_below === undefined ? CLOSED_BELOW : Number(config.gripper_closed_below)
    this.openAbove = config.gripper_open_above === undefined ? OPEN_ABOVE : Number(config.gripper_open_above)
    this.home = Array.isArray(config.home) ? config.home.map(Number) : [0, 0, 0, 90]
    this.names = joints
    this.outputs = new Float32Array(joints.length)
    this.q = this.addresses.map((address) => this.data.qpos[address] ?? 0)
    this.point = this.pose(this.q).point
    this.jacobianWorks = this.probeJacobian()

    this.inputs = ((config.ui as Records | undefined)?.inputs ?? []) as Records[]
    if (this.inputs.length !== AXES.length) throw new Error('RoboSim_ik：需要 x、y、z、pitch 四个输入')
    for (const input of this.inputs) {
      const axis = String(input.name) as Axis
      if (!AXES.includes(axis)) throw new Error(`RoboSim_ik：不认识的输入「${String(input.name)}」`)
      this.sliders.set(axis, { min: Number(input.min), max: Number(input.max), value: Number(input.default) })
    }
    this.grasps = Object.entries((config.grasp ?? {}) as Records).map(([held, value]): Grasp => {
      const spec = (value ?? {}) as Records
      return {
        name: held,
        body: requireNamed(model, model.name_bodyadr, model.nbody, held, '刚体'),
        point: triple(spec.point ?? [0, 0, 0], `RoboSim_ik：grasp.${held}.point`),
        radius: Number(spec.radius),
        kind: spec.kind === 'connect' ? 'connect' : 'weld',
        equality: requireNamed(model, model.name_eqadr, model.neq, `grip_${prefix}gripper_${held}`, '抓取约束'),
      }
    })
    ikTerms.set(name, this)
  }

  // -- what the engine calls ---------------------------------------------------------------------

  getCommand(): Float32Array {
    return this.outputs
  }

  getUiConfig(): { inputs: Records[] } {
    return { inputs: this.inputs.slice() }
  }

  getUiValue(inputName: string): number | undefined {
    return this.sliders.get(inputName as Axis)?.value
  }

  setValue(inputName: string, value: number): number {
    const slider = this.sliders.get(inputName as Axis)
    if (!slider) return 0
    slider.value = Math.min(slider.max, Math.max(slider.min, value))
    return slider.value
  }

  /** An episode begins: aim home again, with nothing held. The reset event puts the arm there. */
  reset(): void {
    AXES.forEach((axis, k) => this.setValue(axis, this.home[k] ?? 0))
    this.holding = null
    this.stale = true
  }

  update(dt: number): void {
    if (!(dt > 0)) return
    if (this.stale || this.data.time < this.lastTime) this.resync()
    this.lastTime = this.data.time

    // The commanded point walks towards its goal at a fixed speed.
    const goal = this.goal()
    const move = this.speed * dt
    const towards = sub(goal.point, this.point)
    const distance = norm(towards)
    this.point = distance > move ? add(this.point, scale(towards, move / distance)) : goal.point

    const n = this.q.length
    for (let iteration = 0; iteration < 4; iteration++) {
      const current = this.pose(this.q)
      const jacobian = this.jacobian(current)
      const transposed = transpose(jacobian)
      const normal = multiply(jacobian, transposed)
      for (let k = 0; k < normal.length; k++) normal[k]![k] = (normal[k]![k] ?? 0) + DAMPING * DAMPING
      const turn = cross(current.axis, goal.axis)
      const size = norm(turn)
      const error = [
        ...sub(this.point, current.point),
        ...scale(size > TURN_CAP ? scale(turn, TURN_CAP / size) : turn, ORIENTATION),
      ]
      // One elimination serves the error and every column of J: (J Jᵀ + λ²I)⁻¹ [J | e].
      const solved = solve(normal, jacobian.map((row, r) => [...row, error[r] ?? 0]))
      if (!solved) break
      // Centring pulls each joint to the middle of its range; only its part in the null space
      // of the reach is kept, so the pinch point goes where it was told and nowhere else.
      const centre = this.q.map((value, k) => {
        const span = (this.high[k] ?? 1) - (this.low[k] ?? 0)
        return (0.3 * (((this.low[k] ?? 0) + (this.high[k] ?? 0)) / 2 - value)) / span
      })
      const carried = jacobian.map((row) => row.reduce((sum, value, l) => sum + value * (centre[l] ?? 0), 0))
      for (let k = 0; k < n; k++) {
        const task = (transposed[k] ?? []).reduce((sum, value, r) => sum + value * at(solved[r] ?? [], n), 0)
        let spare = centre[k] ?? 0
        for (let r = 0; r < 6; r++) spare -= at(solved[r] ?? [], k) * (carried[r] ?? 0)
        const step = Math.max(-STEP_LIMIT, Math.min(STEP_LIMIT, task + spare))
        this.q[k] = Math.min(this.high[k] ?? 0, Math.max(this.low[k] ?? 0, (this.q[k] ?? 0) + step))
      }
    }
    for (let k = 0; k < this.q.length; k++) this.outputs[k] = this.q[k] ?? 0
    this.manageGrasp()
    this.markGoal()
  }

  dispose(): void {
    ikTerms.delete(this.name)
  }

  // -- what a script or a page may ask ----------------------------------------------------------

  /** Where a point of the world lies in the arm's base frame. */
  toLocal(world: Vec3): Vec3 {
    return unrotate(this.data.xmat, 9 * this.base, sub(world, vec3(this.data.xpos, 3 * this.base)))
  }

  /** Where a point of the arm's base frame lies in the world. */
  toWorld(local: Vec3): Vec3 {
    return add(vec3(this.data.xpos, 3 * this.base), rotate(this.data.xmat, 9 * this.base, local))
  }

  /** Where a direction of the world points in the arm's base frame. */
  toLocalDirection(world: Vec3): Vec3 {
    return unrotate(this.data.xmat, 9 * this.base, world)
  }

  /** The goal as the sliders and the base's pose currently put it, in the world. */
  goal(): Pose {
    const x = this.sliders.get('x')?.value ?? 0
    const y = this.sliders.get('y')?.value ?? 0
    const z = this.sliders.get('z')?.value ?? 0
    const pitch = (this.sliders.get('pitch')?.value ?? 90) * DEG
    const offset = 9 * this.base
    // Down and away from the base, as far as the pitch goes: tilted towards where the goal lies.
    const bearing = Math.atan2(y, x)
    return {
      point: add(vec3(this.data.xpos, 3 * this.base), rotate(this.data.xmat, offset, [x, y, z])),
      axis: rotate(this.data.xmat, offset, [
        Math.cos(pitch) * Math.cos(bearing),
        Math.cos(pitch) * Math.sin(bearing),
        -Math.sin(pitch),
      ]),
    }
  }

  /**
   * Where the arm really is: the pinch point and the tool direction, read from the simulation.
   * The direction is the site's x-axis, the first *column* of its rotation: its first row is the
   * same numbers only where that rotation happens to be symmetric, which hid the difference until
   * an arm was stood round the other way.
   */
  actual(): Pose {
    return { point: vec3(this.data.site_xpos, 3 * this.site), axis: column0(this.data.site_xmat, 9 * this.site) }
  }

  /** The scene's marker bodies by name, faint pair first, where the model has them; else none. */
  private findMarkers(prefix: string): Markers[] | null {
    const body = (suffix: string): number =>
      findNamed(this.model, this.model.name_bodyadr, this.model.nbody, `${prefix}${suffix}`)
    const pairs = ['', '_off'].map((suffix): Markers => ({
      bead: body(`ik_goal${suffix}`),
      tool: body(`ik_tool${suffix}`),
    }))
    return pairs.some((pair) => pair.bead < 0 || pair.tool < 0) ? null : pairs
  }

  /**
   * Show where the arm was asked to go: a bead on the goal point, and a capsule for the tool
   * behind it along the tool's direction. Faint while the hand is on them; amber once it is not,
   * which is the picture of a goal the arm cannot reach. The other pair is kept out of sight.
   *
   * The markers hang under the arm's first link, and what is written is their pose in that
   * link's frame: where they must sit for the next step to put them at the goal in the world.
   * (They hang there, and not loose in the world, because the engine's viewer redraws only
   * bodies with a jointed ancestor; the rest it draws once, where they start.)
   */
  private markGoal(): void {
    const markers = this.markers
    if (!markers || this.link < 0) return
    const goal = this.goal()
    const { point, axis } = this.error()
    const shown = point > MARK_BEYOND_M || axis > MARK_BEYOND_RAD ? 1 : 0
    // The tool comes down from the wrist: the capsule lies behind the point, along its direction.
    const tool = add(goal.point, scale(goal.axis, -TOOL_HALF))
    const rotation = 9 * this.link
    // The link's axes as read in the world: its rotation's three columns.
    const frame: Vec3[] = [0, 1, 2].map((k) => column0(this.data.xmat, rotation + k))
    const here = vec3(this.data.xpos, 3 * this.link)
    // A frame whose z-axis is the tool's direction; x across it, y completing the right hand.
    // The axis it is taken across is whichever of the world's lies least along the tool's.
    const upright: Vec3 = [0, 0, 1]
    const ahead: Vec3 = [1, 0, 0]
    const side = cross(Math.abs(goal.axis[2] ?? 0) < 0.9 ? upright : ahead, goal.axis)
    const across = scale(side, 1 / norm(side))
    const turned: Vec3[] = [across, cross(goal.axis, across), goal.axis]
    markers.forEach((pair, k) => {
      const present = k === shown
      this.hang(pair.bead, present ? goal.point : PARKED, here, frame)
      this.hang(pair.tool, present ? tool : PARKED, here, frame)
      // The link's rotation transposed, times the tool's frame: row by row, a flat 3×3.
      const zero: Vec3 = [0, 0, 0]
      const local = turned.flatMap((_, row) =>
        turned.map((_, col) => dot(frame[row] ?? zero, turned[col] ?? zero)),
      )
      write(quaternion(local, 0), this.model.body_quat, 4 * pair.tool)
    })
  }

  /** Where a marker must sit in the link's frame to be at `world` after the next step. */
  private hang(body: number, world: Vec3, link: Vec3, frame: Vec3[]): void {
    const offset = sub(world, link)
    write(frame.map((axis) => dot(axis, offset)), this.model.body_pos, 3 * body)
  }

  /** Everything the internals panel shows of this arm, read as it is now. */
  snapshot(): ArmSnapshot {
    return {
      joints: this.names,
      target: Array.from(this.outputs),
      actual: this.addresses.map((address) => this.data.qpos[address] ?? 0),
      low: this.low,
      high: this.high,
      command: AXES.map((axis) => this.sliders.get(axis)?.value ?? 0),
      goal: this.goal(),
      pose: this.actual(),
      error: this.error(),
      opening: this.opening(),
      held: this.holding,
    }
  }

  /** The pinch site's rotation in the world, nine row-major numbers. */
  actualRotation(): number[] {
    return Array.from({ length: 9 }, (_, k) => at(this.data.site_xmat, 9 * this.site + k))
  }

  /** The gripper as it is, not as it was told: its opening as a fraction of its travel, 0 closed. */
  opening(): number {
    const low = at(this.model.jnt_range, 2 * this.gripper)
    const span = at(this.model.jnt_range, 2 * this.gripper + 1) - low
    return span > 0 ? (this.jaw() - low) / span : 0
  }

  /** How far the arm is from its goal: the pinch point in metres, the tool direction in radians. */
  error(): { point: number; axis: number } {
    const actual = this.actual()
    const goal = this.goal()
    return {
      point: norm(sub(actual.point, goal.point)),
      axis: Math.acos(Math.min(1, Math.max(-1, dot(actual.axis, goal.axis)))),
    }
  }

  /** How far the commanded point still has to travel before it reaches its goal. */
  remaining(): number {
    return norm(sub(this.goal().point, this.point))
  }

  /** Where the body named is in the world; `null` if the model has no such body. */
  body(name: string): Vec3 | null {
    const found = findNamed(this.model, this.model.name_bodyadr, this.model.nbody, name)
    return found < 0 ? null : vec3(this.data.xpos, 3 * found)
  }

  /** The jaw's angle: near its low end it is closed, near its high end open. */
  jaw(): number {
    return this.data.qpos[this.model.jnt_qposadr[this.gripper] ?? 0] ?? 0
  }

  get held(): string | null {
    return this.holding
  }

  // -- inside ------------------------------------------------------------------------------------

  /** The pinch point and tool direction at joint values `q`: kinematics on the scratch data. */
  private pose(q: readonly number[]): Pose {
    this.addresses.forEach((address, k) => {
      this.scratch.qpos[address] = q[k] ?? 0
    })
    this.mujoco.mj_kinematics(this.model, this.scratch)
    this.mujoco.mj_comPos(this.model, this.scratch)
    return {
      point: vec3(this.scratch.site_xpos, 3 * this.site),
      axis: column0(this.scratch.site_xmat, 9 * this.site),
    }
  }

  /** Whether this MuJoCo build's `mj_jacSite` fills the arrays it is handed. */
  private probeJacobian(): boolean {
    try {
      this.jacp.fill(0)
      this.mujoco.mj_jacSite(this.model, this.scratch, this.jacp, this.jacr, this.site)
      return this.jacp.some((value) => value !== 0)
    } catch {
      return false
    }
  }

  /** The 6×n Jacobian at the solver's joints: three rows of translation, three of rotation (scaled). */
  private jacobian(current: Pose): number[][] {
    const n = this.q.length
    const rows = Array.from({ length: 6 }, () => new Array<number>(n).fill(0))
    if (this.jacobianWorks) {
      this.pose(this.q)
      this.mujoco.mj_jacSite(this.model, this.scratch, this.jacp, this.jacr, this.site)
      this.dofs.forEach((dof, k) => {
        for (let r = 0; r < 3; r++) {
          rows[r]![k] = at(this.jacp, 3 * dof + r)
          rows[r + 3]![k] = ORIENTATION * at(this.jacr, 3 * dof + r)
        }
      })
      return rows
    }
    // Finite differences of the pose: slower, and as exact as the solver needs.
    for (let k = 0; k < n; k++) {
      const q = this.q.slice()
      const forward = (q[k] ?? 0) + EPSILON <= (this.high[k] ?? 0)
      q[k] = (q[k] ?? 0) + (forward ? EPSILON : -EPSILON)
      const moved = this.pose(q)
      const sign = forward ? 1 : -1
      const turn = cross(current.axis, moved.axis)
      for (let r = 0; r < 3; r++) {
        rows[r]![k] = (sign * ((moved.point[r] ?? 0) - (current.point[r] ?? 0))) / EPSILON
        rows[r + 3]![k] = (ORIENTATION * sign * (turn[r] ?? 0)) / EPSILON
      }
    }
    return rows
  }

  /** After a reset the joints are wherever the reset event put them: start the solver from there. */
  private resync(): void {
    this.q = this.addresses.map((address) => this.data.qpos[address] ?? 0)
    this.point = this.pose(this.q).point
    for (let k = 0; k < this.q.length; k++) this.outputs[k] = this.q[k] ?? 0
    this.holding = null
    this.stale = false
  }

  private manageGrasp(): void {
    const jaw = this.jaw()
    if (this.holding === null) {
      if (jaw >= this.closedBelow) return
      const pinch = vec3(this.data.site_xpos, 3 * this.site)
      const grasp = this.grasps.find((candidate) => {
        const taken = add(
          vec3(this.data.xpos, 3 * candidate.body),
          rotate(this.data.xmat, 9 * candidate.body, candidate.point),
        )
        return norm(sub(taken, pinch)) < candidate.radius
      })
      if (!grasp) return
      const slot = 11 * grasp.equality
      if (grasp.kind === 'weld') {
        // The body as it lies this instant, in the jaws' frame: nothing of the anchor, then
        // its position, then its rotation as a quaternion.
        const between = sub(vec3(this.data.xpos, 3 * grasp.body), vec3(this.data.xpos, 3 * this.jaws))
        const pose = [0, 0, 0, ...unrotate(this.data.xmat, 9 * this.jaws, between)]
        const rotation = quaternion(relativeRotation(this.data.xmat, 9 * this.jaws, 9 * grasp.body), 0)
        ;[...pose, ...rotation].forEach((value, k) => {
          this.model.eq_data[slot + k] = value
        })
      } else {
        // One point in the jaws — the pinch site — held to one point of the cloth.
        for (let k = 0; k < 3; k++) {
          this.model.eq_data[slot + k] = at(this.model.site_pos, 3 * this.site + k)
          this.model.eq_data[slot + 3 + k] = grasp.point[k] ?? 0
        }
      }
      this.data.eq_active[grasp.equality] = 1
      this.holding = grasp.name
    } else if (jaw > this.openAbove) {
      const held = this.grasps.find((candidate) => candidate.name === this.holding)
      if (held) this.data.eq_active[held.equality] = 0
      this.holding = null
    }
  }
}

function write(values: readonly number[], into: Indexable, at: number): void {
  values.forEach((value, k) => {
    into[at + k] = value
  })
}

/** The one command an arm scene's manifest may name. */
export const ikPlugin = { commands: { RoboSim_ik: IkCommand } }
