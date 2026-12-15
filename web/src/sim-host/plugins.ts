/**
 * RoboSim's MDP terms for mjswan (design D5).
 *
 * The engine's public API neither exposes joint state nor lets a host write it, so state is
 * read where the engine already assembles it — inside the policy's own observation pass —
 * and written where it already randomises episodes — in a reset event. A scene opts in by
 * naming these terms in its manifest, under the names exported in `plugins` at the bottom.
 *
 * The classes are not imported from mjswan: that package ships its plugin base classes as
 * TypeScript sources, and pulling them in would mean bundling a second copy of the engine.
 * They follow its protocols structurally, checked against mjswan 0.14.0's `core/` sources:
 *
 *   observation  new Term(runner, entry)   size · compute(state)
 *   termination  new Term(runner, config)  evaluate(state)
 *   event        new Term(config)          onReset(context)
 *
 * `runner.getContext()` yields `{ mjModel, mjData, commandManager }`; `state` is what the
 * policy is fed, its `jointPos` / `jointVel` ordered by the policy's `policy_joint_names`.
 */

import type { TapFrame } from '../shared/protocol'

// ── structural views of what the engine hands a term ─────────────────────────────────────

export interface Indexable {
  [index: number]: number
}

export interface MjModel {
  njnt: number
  nq: number
  nv: number
  nu: number
  /** The model's name table, NUL-separated. */
  names: ArrayLike<number> | ArrayBuffer
  nbody: number
  nsite: number
  neq: number
  name_jntadr: Indexable
  name_bodyadr: Indexable
  name_siteadr: Indexable
  name_eqadr: Indexable
  jnt_qposadr: Indexable
  jnt_dofadr: Indexable
  jnt_type: Indexable
  jnt_range: Indexable
  /** A site's position in its body's frame; an equality constraint's data, 11 numbers each. */
  site_pos: Indexable
  eq_data: Indexable
  /** Each body's parent, and its pose in the parent's frame — three numbers, then four (w, x, y, z). */
  body_parentid: Indexable
  body_pos: Indexable
  body_quat: Indexable
}

export interface MjData {
  qpos: Indexable
  qvel: Indexable
  ctrl: Indexable
  /** Seconds since the episode began: `mj_resetData` zeroes it. */
  time: number
  /** World poses: body positions and 3×3 rotations, site positions, the switched-on equalities. */
  xpos: Indexable
  xmat: Indexable
  site_xpos: Indexable
  site_xmat: Indexable
  eq_active: Indexable
}

/** The MuJoCo module a command term is handed: enough to do kinematics on a scratch `MjData`. */
export interface MujocoModule {
  MjData: new (model: MjModel) => MjData
  mj_kinematics(model: MjModel, data: MjData): void
  mj_comPos(model: MjModel, data: MjData): void
  mj_jacSite(
    model: MjModel,
    data: MjData,
    jacp: Float64Array,
    jacr: Float64Array,
    site: number,
  ): unknown
}

interface CommandManager {
  /** The named term's current vector. */
  getCommand(group: string): Float32Array
}

export interface RunnerContext {
  mjModel: MjModel | null
  mjData: MjData | null
  commandManager?: CommandManager | null
  mujoco?: MujocoModule | null
}

export interface Runner {
  getContext(): RunnerContext | null
  getPolicyJointNames(): string[]
  getLastActions(): Float32Array
}

export interface PolicyState {
  jointPos: Float32Array
  jointVel?: Float32Array
}

export interface ResetContext {
  mjModel: MjModel | null
  mjData: MjData | null
}

export function nameTable(model: MjModel): Uint8Array {
  const raw: unknown = model.names
  if (typeof raw === 'number') {
    throw new Error('robosim 插件：这个 MuJoCo 构建把名称表暴露为裸指针，无法读取关节名')
  }
  return raw instanceof ArrayBuffer ? new Uint8Array(raw) : new Uint8Array(raw as ArrayLike<number>)
}

/** Joint names in model order, decoded the way the engine's own `PolicyStateBuilder` does. */
export function jointNames(model: MjModel): string[] {
  const bytes = nameTable(model)
  const decoder = new TextDecoder()
  const names: string[] = []
  for (let joint = 0; joint < model.njnt; joint++) {
    const start = model.name_jntadr[joint] ?? 0
    let end = start
    while (end < bytes.length && bytes[end] !== 0) end++
    names.push(decoder.decode(bytes.subarray(start, end)))
  }
  return names
}

/** Where `name` is in a list: by itself, else by its last segment (mjlab writes `robot/joint`). */
function indexByName(names: string[], name: string): number {
  const exact = names.indexOf(name)
  if (exact >= 0) return exact
  const bySuffix = names.flatMap((other, index) => (other.endsWith(`/${name}`) ? [index] : []))
  return bySuffix.length === 1 ? (bySuffix[0] ?? -1) : -1
}

/** Where a joint is in the model: by its name, else by the last segment of it. -1 if absent. */
export function findJoint(model: MjModel, name: string): number {
  return indexByName(jointNames(model), name)
}

/** The NUL-terminated string at `start` in the model's name table. */
function nameAt(model: MjModel, start: number): string {
  const bytes = nameTable(model)
  let end = start
  while (end < bytes.length && bytes[end] !== 0) end++
  return new TextDecoder().decode(bytes.subarray(start, end))
}

/** Where `name` is among the `count` objects whose names start at `starts[i]`; -1 if absent. */
export function findNamed(model: MjModel, starts: Indexable, count: number, name: string): number {
  for (let index = 0; index < count; index++) {
    if (nameAt(model, starts[index] ?? 0) === name) return index
  }
  return -1
}

/** A model object by name, or a thrown error naming what the scene asked for. */
export function requireNamed(
  model: MjModel,
  starts: Indexable,
  count: number,
  name: unknown,
  what: string,
): number {
  const found = typeof name === 'string' ? findNamed(model, starts, count, name) : -1
  if (found < 0) throw new Error(`模型里没有${what}「${String(name)}」`)
  return found
}

/** `value` as a list of strings: what a term's `bodies` or `sites` is written as. */
export function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

/** The joints a term reads: those it names, else the policy's own; never none. */
function jointList(named: unknown, policyJoints: string[]): string[] {
  const names = Array.isArray(named) ? named.filter((name): name is string => typeof name === 'string') : []
  const joints = names.length > 0 ? names : policyJoints
  if (joints.length === 0) {
    throw new Error('robosim 插件：没有可读的关节——请在配置里写 joints，或给策略设 policy_joint_names')
  }
  return joints
}

function copy(source: Indexable | undefined, length: number): number[] {
  const out = new Array<number>(length)
  for (let i = 0; i < length; i++) out[i] = source?.[i] ?? 0
  return out
}

// ── random numbers ───────────────────────────────────────────────────────────────────────

/** mulberry32: small, seedable, and plenty for where an episode starts. */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** The reset randomisation's source. Unseeded it is `Math.random`; seeded, a run repeats. */
export const random: { next: () => number; seed: (seed: number) => void } = {
  next: Math.random,
  seed(seed) {
    this.next = Number.isFinite(seed) ? mulberry32(seed) : Math.random
  },
}

// ── the state tap ────────────────────────────────────────────────────────────────────────

/** One pass of the observation: what the policy saw, before its action existed. */
interface Seen {
  episode: number
  time: number
  /** The policy joints' positions and velocities, in the policy's order. */
  jointPos: number[]
  jointVel: number[]
  qpos: number[]
  qvel: number[]
  obs: number[]
  command: number[]
}

/**
 * Where the observation term leaves what it saw, once per control step, and where the rest
 * of the Sim Host reads it. A frame pairs step *t*'s observation with the action the policy
 * produced from it, which is why a frame is one step behind: at step *t + 1* the runner
 * holds the action it stored at step *t*.
 */
export class StateTap {
  /** Control steps the policy has run since the Sim Host started. */
  tick = 0
  /** Observation passes since the Sim Host started, counted whether or not a frame was recorded. */
  passes = 0
  latest: TapFrame | null = null
  /**
   * What the observation terms after the joint-state one gave at the step of `latest`: the rest
   * of what the policy was shown, in the order the terms ran. A recorded frame carries only the
   * joint-state term's part; together the two are the whole observation.
   */
  rest: number[] = []
  private seen: Seen | null = null
  /** Being gathered for the step in progress. */
  private late: number[] = []
  private readonly listeners = new Set<(frame: TapFrame) => void>()

  onFrame(listener: (frame: TapFrame) => void): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  /**
   * Called by every observation term that runs after the joint-state one, with what it gave: the
   * joint-state term runs first at each step, which is when what was gathered belongs to the
   * step before and is taken.
   */
  noteLate(values: readonly number[]): void {
    this.late.push(...values)
  }

  /** Called by the observation term at every control step, before the policy runs. */
  note(seen: Seen, lastAction: Float32Array, ctrl: Indexable | undefined, nu: number): void {
    this.passes += 1
    const previous = this.seen
    this.seen = seen
    const rest = this.late
    this.late = []
    if (!previous || previous.episode !== seen.episode) return // a reset came between: no action followed
    const frame: TapFrame = {
      tick: ++this.tick,
      time: previous.time,
      jointPos: previous.jointPos,
      jointVel: previous.jointVel,
      qpos: previous.qpos,
      qvel: previous.qvel,
      ctrl: copy(ctrl, nu),
      obs: previous.obs,
      command: previous.command,
      action: Array.from(lastAction),
    }
    this.latest = frame
    this.rest = rest
    for (const listener of this.listeners) listener(frame)
  }
}

export const tap = new StateTap()

// ── episodes ─────────────────────────────────────────────────────────────────────────────

export interface EpisodeStart {
  /** Which episode this is since the Sim Host started; the first is 1. */
  episode: number
  /** The control step, and the observation pass, the episode began at. */
  tick: number
  pass: number
  /** The joint positions the episode starts from. */
  jointPos: number[]
}

export interface FiredTermination {
  term: string
  tick: number
  jointPos: number[]
}

/** An episode that has just been closed by a reset. */
export interface ClosedEpisode {
  episode: number
  startTick: number
  endTick: number
  /** The RoboSim termination that ended it, when one did. */
  endedBy: FiredTermination | null
}

/**
 * Counts an episode's steps and remembers which RoboSim termination ended it. A reset event
 * term reports starts as they happen; for a scene without one the Sim Host reports them from
 * the engine's own episode counter. A scene may have several reset terms — one per arm, say —
 * and each of them reports the same start: it is counted once. Reporting an end to the page is
 * the Sim Host's job: only it can tell a termination's reset from a person pressing "reset".
 */
export class EpisodeTracker {
  current: EpisodeStart | null = null
  lastClosed: ClosedEpisode | null = null
  /** Seconds per control step; the Sim Host sets it from the document. */
  controlDt = 0
  private fired: FiredTermination[] = []

  /** Steps the current episode has run. */
  steps(): number {
    return this.current ? tap.tick - this.current.tick : 0
  }

  seconds(): number {
    return this.steps() * this.controlDt
  }

  /** An episode begins from `jointPos`. Called by whichever path the scene allows, at every reset. */
  noteReset(jointPos: number[]): void {
    // Every reset term reports within one control step, between two observation passes: a report
    // in the pass the last one came from is that same reset again.
    if (this.current && this.current.pass === tap.passes) return
    const previous = this.current
    this.lastClosed = previous
      ? { episode: previous.episode, startTick: previous.tick, endTick: tap.tick, endedBy: this.fired[0] ?? null }
      : null
    this.current = { episode: (previous?.episode ?? 0) + 1, tick: tap.tick, pass: tap.passes, jointPos }
    this.fired = []
  }

  /** A RoboSim termination's condition turned true, this step. */
  noteFired(term: string, jointPos: number[]): void {
    this.fired.push({ term, tick: tap.tick, jointPos })
  }
}

export const tracker = new EpisodeTracker()

// ── the terms ────────────────────────────────────────────────────────────────────────────

/**
 * `RoboSim_joint_state` — what the policy is given: named joints' positions, their
 * velocities, then the current vector of one command group.
 *
 *   { "name": "RoboSim_joint_state", "joints": ["slider", "hinge"], "command": "drive" }
 *
 * Joints are named because a policy's own `policy_joint_names` are only the ones it drives
 * (the engine requires an actuator behind each): a joint nothing drives — a pole hinged on
 * a cart — is observed here. Without `joints` the policy's own are read; `command` and
 * `joint_vel` are optional.
 */
export class JointStateObservation {
  readonly size: number
  private readonly runner: Runner
  private readonly model: MjModel
  private readonly data: MjData
  private readonly qposAdr: number[] = []
  private readonly qvelAdr: number[] = []
  private readonly commandGroup: string | null
  private readonly withVelocity: boolean
  /** Whether this term is the one that records each step's state; a second joint term is not. */
  private readonly records: boolean

  constructor(runner: Runner, config: Record<string, unknown>) {
    const context = runner.getContext()
    if (!context?.mjModel || !context.mjData) {
      throw new Error('RoboSim_joint_state：构造时拿不到 MuJoCo 模型')
    }
    this.runner = runner
    this.model = context.mjModel
    this.data = context.mjData
    const names = jointList(config.joints, runner.getPolicyJointNames())
    for (const name of names) {
      const joint = findJoint(context.mjModel, name)
      if (joint < 0) throw new Error(`RoboSim_joint_state：模型里没有关节「${name}」`)
      this.qposAdr.push(context.mjModel.jnt_qposadr[joint] ?? 0)
      this.qvelAdr.push(context.mjModel.jnt_dofadr[joint] ?? 0)
    }
    this.commandGroup = typeof config.command === 'string' ? config.command : null
    this.withVelocity = config.joint_vel !== false
    this.records = config.tap !== false
    const commands = this.commandGroup ? (context.commandManager?.getCommand(this.commandGroup).length ?? 0) : 0
    this.size = names.length * (this.withVelocity ? 2 : 1) + commands
  }

  compute(_state: PolicyState): Float32Array {
    const jointPos = this.qposAdr.map((adr) => this.data.qpos[adr] ?? 0)
    const jointVel = this.withVelocity ? this.qvelAdr.map((adr) => this.data.qvel[adr] ?? 0) : []
    const command = this.commandGroup
      ? Array.from(this.runner.getContext()?.commandManager?.getCommand(this.commandGroup) ?? [])
      : []
    const obs = [...jointPos, ...jointVel, ...command]
    if (!this.records) return Float32Array.from(obs)
    tap.note(
      {
        episode: tracker.current?.episode ?? 0,
        time: this.data.time,
        jointPos,
        jointVel,
        qpos: copy(this.data.qpos, this.model.nq),
        qvel: copy(this.data.qvel, this.model.nv),
        obs,
        command,
      },
      this.runner.getLastActions(),
      this.data.ctrl,
      this.model.nu,
    )
    return Float32Array.from(obs)
  }
}

/**
 * `RoboSim_joint_limit` — the episode ends once a joint's position leaves [-limit, limit].
 *
 *   { "name": "RoboSim_joint_limit", "params": { "joint": "hinge", "limit": 0.35 } }
 */
export class JointLimitTermination {
  private readonly data: MjData
  private readonly qposAdr: number
  private readonly limit: number
  private readonly term: string

  constructor(runner: Runner, config: { name: string; params?: Record<string, unknown> }) {
    const params = config.params ?? {}
    const context = runner.getContext()
    const joint = typeof params.joint === 'string' ? params.joint : ''
    const index = context?.mjModel ? findJoint(context.mjModel, joint) : -1
    if (!context?.mjModel || !context.mjData || index < 0) {
      throw new Error(`RoboSim_joint_limit：模型里没有关节「${joint}」`)
    }
    this.data = context.mjData
    this.qposAdr = context.mjModel.jnt_qposadr[index] ?? 0
    this.limit = Number(params.limit)
    if (!(this.limit > 0)) {
      throw new Error('RoboSim_joint_limit：params.limit 必须是正数')
    }
    this.term = config.name
  }

  evaluate(_state: PolicyState): boolean {
    const value = this.data.qpos[this.qposAdr] ?? 0
    if (Math.abs(value) <= this.limit) return false
    // What the joints were as the episode ended, as the last observation read them.
    tracker.noteFired(this.term, tap.latest?.jointPos ?? [])
    return true
  }
}

interface ValueRange {
  lo: number
  hi: number
  /** Draw the magnitude, then pick a side at random. */
  eitherSide: boolean
}

/** A number, `[lo, hi]`, or `{ "magnitude": [lo, hi] }` for a value as likely one way as the other. */
function rangeOf(spec: unknown, where: string): ValueRange {
  if (typeof spec === 'number' && Number.isFinite(spec)) return { lo: spec, hi: spec, eitherSide: false }
  const pair = (value: unknown): [number, number] => {
    if (!Array.isArray(value) || value.length !== 2) {
      throw new Error(`RoboSim_reset_joints：${where} 应写成 [最小值, 最大值]`)
    }
    const lo = Number(value[0])
    const hi = Number(value[1])
    if (!Number.isFinite(lo) || !Number.isFinite(hi) || lo > hi) {
      throw new Error(`RoboSim_reset_joints：${where} 不是合法的范围`)
    }
    return [lo, hi]
  }
  if (Array.isArray(spec)) {
    const [lo, hi] = pair(spec)
    return { lo, hi, eitherSide: false }
  }
  if (spec && typeof spec === 'object' && 'magnitude' in spec) {
    const [lo, hi] = pair((spec as { magnitude: unknown }).magnitude)
    return { lo, hi, eitherSide: true }
  }
  throw new Error(`RoboSim_reset_joints：${where} 应是 [最小值, 最大值] 或 { "magnitude": […] }`)
}

/**
 * `RoboSim_reset_joints` — at every episode start, draw starting values for named joints.
 *
 *   { "name": "RoboSim_reset_joints",
 *     "params": { "position": { "hinge": { "magnitude": [0.05, 0.2] } },
 *                 "velocity": { "slider": [-0.3, 0.3], "wrist_roll": 0.0 } } }
 *
 * A range is uniform within `[lo, hi]`; a `magnitude` range draws the size and then one of
 * the two signs; a single number is exactly that value, as the arm scenes write for a servo
 * that starts at rest. Runs where the engine already resets: after the physics state is reset,
 * before the policy, the actions and the commands are.
 */
export class ResetJointsEvent {
  private readonly positions: [name: string, range: ValueRange][] = []
  private readonly velocities: [name: string, range: ValueRange][] = []

  constructor(config: { params?: Record<string, unknown> }) {
    const params = config.params ?? {}
    for (const [joint, spec] of Object.entries(params.position ?? {})) {
      this.positions.push([joint, rangeOf(spec, `position.${joint}`)])
    }
    for (const [joint, spec] of Object.entries(params.velocity ?? {})) {
      this.velocities.push([joint, rangeOf(spec, `velocity.${joint}`)])
    }
    if (this.positions.length === 0 && this.velocities.length === 0) {
      throw new Error('RoboSim_reset_joints：params 里没有 position 或 velocity')
    }
  }

  onReset(context: ResetContext): void {
    const { mjModel, mjData } = context
    if (!mjModel || !mjData) throw new Error('RoboSim_reset_joints：重置时拿不到 MuJoCo 模型')
    for (const [name, range] of this.positions) {
      const joint = findJoint(mjModel, name)
      if (joint < 0) throw new Error(`RoboSim_reset_joints：模型里没有关节「${name}」`)
      const magnitude = range.lo + random.next() * (range.hi - range.lo)
      const sign = range.eitherSide && random.next() < 0.5 ? -1 : 1
      mjData.qpos[mjModel.jnt_qposadr[joint] ?? 0] = sign * magnitude
    }
    for (const [name, range] of this.velocities) {
      const joint = findJoint(mjModel, name)
      if (joint < 0) throw new Error(`RoboSim_reset_joints：模型里没有关节「${name}」`)
      mjData.qvel[mjModel.jnt_dofadr[joint] ?? 0] = range.lo + random.next() * (range.hi - range.lo)
    }
    tracker.noteReset(Array.from({ length: mjModel.nq }, (_, i) => mjData.qpos[i] ?? 0))
  }
}

/** What a scene's manifest may name. Registered with every load; instance-scoped, no globals. */
export const plugins = {
  observations: { RoboSim_joint_state: JointStateObservation },
  terminations: { RoboSim_joint_limit: JointLimitTermination },
  events: { RoboSim_reset_joints: ResetJointsEvent },
}
