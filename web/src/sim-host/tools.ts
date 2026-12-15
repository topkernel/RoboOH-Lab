/**
 * The tools a dialogue agent has in an arm scene — `move`, `hold`, `capture_scene`, `finish` — as the
 * Sim Host performs them.
 *
 * Their names, arguments and the shape of their results follow Open-RUA's uni-robot-agent (its
 * "Clean Mode"), so that its planner can drive these scenes as it drives any other. A pose is the
 * grasp site's in the world, `[x, y, z, roll, pitch, yaw]`: metres, and fixed-axis XYZ radians. A
 * move is limited in steps, and an episode in its length. And a result says three separate things:
 * whether the call ran (`call_ok`), whether the arm arrived (`feedback`) — and nothing about whether
 * the task is done, which only `finish` records, as the agent's own claim.
 *
 * One thing is this host's own: how long a step is. The schema allows a move at most 24 steps, and
 * the arm's control runs at 50 Hz, so a step here is a fifth of a second — ten control steps — which
 * every result states (`feedback.step_s`) for whoever writes the agent's briefing.
 *
 * The arm reaches its pinch point in a vertical plane only, with a pitch between level and straight
 * down. So a target's rotation is taken as the direction its x-axis asks for, brought to the nearest
 * pitch the arm has, and the angle left over is reported as the orientation error, never hidden.
 */

import type { RuaArm } from '../shared/scene'
import { eulerXyz, dot, norm, sub, xAxisOf, type Vec3 } from './spatial'
import type { IkCommand } from './ik'

type Records = Record<string, unknown>

/** One step of a tool call: ten of the arm's 50 Hz control steps. */
export const TOOL_STEP_S = 0.2
const CONTROL_STEPS_PER_STEP = 10
const MAX_MOVE_STEPS = 24
const MAX_HOLD_STEPS = 40
/** What counts as having arrived, where the call does not say: a centimetre and six degrees. These
 * scenes' own waypoints are two to five centimetres apart, so a call allowed to stop two
 * centimetres short would never put the hand on anything. */
const POSITION_TOLERANCE_M = 0.01
const ORIENTATION_TOLERANCE_RAD = 0.1
/** What counts as the gripper having reached an opening that was asked for. */
const OPENING_TOLERANCE = 0.05
/** A command below this is a close: answered by holding something, at whatever opening it leaves the jaws. */
const CLOSING_BELOW = 0.5
/** A move is stalled when, for this long, the hand has come neither a millimetre closer to its goal
 * nor a hundredth of a radian nearer its direction. */
const STALL_M = 0.001
const STALL_RAD = 0.01
const STALL_S = 1
/** How many control steps a fresh episode has run at its first frame. */
const FRESH_STEPS = 1
const RAD = 180 / Math.PI
const FINISH_STATUSES = ['success', 'failure', 'give_up']

/** What the tools need from the scene in the viewport; the Sim Host provides it. */
export interface ToolContext {
  /** The scene's `rua` binding: the arms a call may address, by name. */
  rua: { arms: Record<string, RuaArm> } | null
  /** The `RoboSim_ik` term behind a command group; throws when the scene has none. */
  arm(command: string): IkCommand
  /** An input's bounds, and what it is set to now. */
  limits(id: string): [number, number]
  current(id: string): number
  setCommand(id: string, value: number): void
  /** Resolves after the next rendered frame. */
  nextFrame(): Promise<void>
  /** The episode as it stands: its number, how far it has run, how long it may, and how the one before ended. */
  episode(): {
    /** The episode's number as the page counts them. */
    number: number
    /** The engine's own count of episodes: it moves the moment a reset lands. */
    serial: number
    /** Control steps run so far. */
    steps: number
    controlDt: number
    lengthS: number | null
    /** The termination that has ended this episode, where the scene holds it on its last frame. */
    endedBy: string | null
    /** Whether the simulation is running. A held frame is not; neither is a paused one. */
    running: boolean
    /** How the episode before this one ended: its number, its termination, and the control steps it had run. */
    previous: { episode: number; term: string; steps: number } | null
  }
  /** Where the things the scene's policy observes are, in the world, by body name. */
  objects(): Record<string, Vec3>
  /** Stops the simulation where it is: an episode that ended under a tool's hand must not run on. */
  pause(): void
  /** The viewport as it is, as a data URL. */
  capture(): Promise<string>
}

export interface ToolCall {
  call_id: string
  session_id: string
  name: string
  arguments: Records
  timeout_s: number
}

/** What the Sim Host wraps into a `tool_result`. */
export interface ToolOutcome {
  call_ok: boolean
  error: string | null
  state: Records
  feedback: Records
  /** Steps of the episode's budget left, where it has a budget. */
  remaining_steps: number | null
  elapsed_ms: number
}

/** A call that cannot be run: its argument named, so that the agent can fix it. */
class Rejected extends Error {}

/** What a call waits on, and when it has waited long enough. */
interface Guard {
  generation: number
  /** `performance.now()` after which the call is given up. */
  until: number
}

const round = (value: number): number => Math.round(value * 1e5) / 1e5
const rounded = (values: number[]): number[] => values.map(round)

/** `args[name]` as an integer within `[low, high]`, or `fallback` when it is left out. */
function whole(args: Records, name: string, fallback: number, low: number, high: number): number {
  if (args[name] === undefined || args[name] === null) return fallback
  const value = Number(args[name])
  if (!Number.isInteger(value) || value < low || value > high) {
    throw new Rejected(`${name} 应是 ${low}–${high} 的整数`)
  }
  return value
}

/** `args[name]` as a positive number, or `fallback` when it is left out. */
function positive(args: Records, name: string, fallback: number): number {
  if (args[name] === undefined || args[name] === null) return fallback
  const value = Number(args[name])
  if (!(value > 0)) throw new Rejected(`${name} 应是正数`)
  return value
}

/** Six finite numbers, as a pose is written. */
function poseOf(value: unknown, where: string): { position: Vec3; angles: Vec3 } {
  const list = Array.isArray(value) ? value.map(Number) : []
  if (list.length !== 6 || list.some((entry) => !Number.isFinite(entry))) {
    throw new Rejected(`${where} 应写成 [x, y, z, roll, pitch, yaw]：世界坐标下的米与弧度`)
  }
  return { position: [list[0] ?? 0, list[1] ?? 0, list[2] ?? 0], angles: [list[3] ?? 0, list[4] ?? 0, list[5] ?? 0] }
}

/** How the gripper stands against the opening a call asked for. */
type Opening = 'not_requested' | 'reached' | 'holding' | 'pending'

/** Where the hand is against one target. */
interface Arrival {
  pose_reached: boolean
  position_error_m: number
  orientation_error_rad: number
  opening: Opening
}

interface Target {
  name: string
  arm: IkCommand
  gripper: string
  /** What was asked for, in the world. */
  position: Vec3
  axis: Vec3
  /** The opening asked for, or null to leave the gripper's command as it is. */
  opening: number | null
  /** Where the arm was actually sent: the goal clipped to what the arm has. */
  sent: Vec3
}

/**
 * The tools, one set per loaded scene. Calls run one at a time — a scene has one pair of hands —
 * each against the episode as it was when the call began.
 */
export class AgentTools {
  /** What the agent said of the episode it finished, and which episode that was. */
  claim: { episode: number; status: string; summary: string } | null = null
  private claimEpisode = -1
  private queue: Promise<unknown> = Promise.resolve()
  /** Bumped when the scene changes under a call, which then gives up at its next frame. */
  private generation = 0

  constructor(private readonly context: ToolContext) {}

  /** Runs one call once any call before it is done. */
  submit(call: ToolCall): Promise<ToolOutcome> {
    const run = this.queue.then(() => this.execute(call, this.generation))
    this.queue = run.catch(() => undefined)
    return run
  }

  /** Leaves every call waiting: the scene is being changed or closed. */
  abort(): void {
    this.generation += 1
    this.claim = null
  }

  private async execute(call: ToolCall, generation: number): Promise<ToolOutcome> {
    const started = performance.now()
    const until = started + this.timeoutOf(call.timeout_s)
    const guard = { generation, until }
    try {
      return await this.perform(call, guard, started)
    } catch (error) {
      if (!(error instanceof Rejected)) throw error
      return this.failed(error.message, 'planning_rejected', started)
    }
  }

  /** A call that did not run, said in the shape of one that did. */
  private failed(error: string, reason: string, started: number): ToolOutcome {
    return {
      call_ok: false,
      error,
      state: this.state(),
      feedback: { stop_reason: reason, no_execution: true, step_s: TOOL_STEP_S },
      remaining_steps: this.remainingSteps(),
      elapsed_ms: Math.round(performance.now() - started),
    }
  }

  private async perform(call: ToolCall, guard: Guard, started: number): Promise<ToolOutcome> {
    const episode = this.context.episode()
    if (this.claimEpisode !== episode.number) {
      this.claimEpisode = episode.number
      this.claim = null
    }
    const outcome =
      call.name === 'move'
        ? await this.move(call.arguments, guard)
        : call.name === 'hold'
          ? await this.hold(call.arguments, guard)
          : call.name === 'capture_scene'
            ? await this.capture(call.arguments)
            : call.name === 'finish'
              ? this.finish(call.arguments)
              : null
    if (!outcome) throw new Rejected(`这个场景没有工具「${call.name}」`)
    // An episode that ended under the call is the one to describe, not the next one the scene
    // has already begun: ended, by what, and with no budget left. Where the scene went straight
    // on, the arms and objects cannot be brought back: they are the next episode's, and said so.
    const after = this.context.episode()
    const previous = after.previous
    // Where the scene holds the episode on its last frame, the engine still says what ended
    // it and how far it had run; where it has reset already, only the Sim Host's report does.
    const held = after.endedBy !== null
    const state: Records =
      outcome.feedback.stop_reason === 'native_end'
        ? {
            ...this.state(),
            episode: episode.number,
            ended: true,
            terminated_by: after.endedBy ?? previous?.term ?? null,
            native_steps: held ? after.steps : (previous?.steps ?? 0),
            ...(previous?.episode === episode.number && after.serial !== episode.serial
              ? { next_episode_started: Math.max(after.number, episode.number + 1) }
              : {}),
          }
        : this.state()
    return {
      call_ok: true,
      error: null,
      state,
      ...outcome,
      remaining_steps: outcome.feedback.stop_reason === 'native_end' ? 0 : this.remainingSteps(),
      elapsed_ms: Math.round(performance.now() - started),
    }
  }

  private timeoutOf(seconds: number): number {
    return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : 30_000
  }

  // -- move ---------------------------------------------------------------------------------------

  private async move(args: Records, guard: Guard): Promise<{ feedback: Records }> {
    if (!Array.isArray(args.targets) || args.targets.length === 0) throw new Rejected('move 需要 targets，至少一个')
    // What is asked is checked before whether it can be run: a target that is nonsense is the
    // thing to fix, whatever state the simulation is in.
    const maxSteps = whole(args, 'max_steps', MAX_MOVE_STEPS, 1, MAX_MOVE_STEPS)
    const positionTolerance = positive(args, 'position_tolerance_m', POSITION_TOLERANCE_M)
    const orientationTolerance = positive(args, 'orientation_tolerance_rad', ORIENTATION_TOLERANCE_RAD)
    const targets = args.targets.map((target, index) => this.plan(target, index))
    this.needsMotion()

    // Every target is commanded at once: a list of two coordinates the two arms' steps, and is not
    // an order in time.
    for (const target of targets) {
      const local = target.arm.toLocal(target.sent)
      const aimed: readonly (readonly [string, number])[] = [
        ['x', local[0] ?? 0],
        ['y', local[1] ?? 0],
        ['z', local[2] ?? 0],
        ['pitch', this.pitchOf(target)],
      ]
      for (const [axis, value] of aimed) this.context.setCommand(`${this.commandOf(target)}:${axis}`, value)
      if (target.opening !== null) this.context.setCommand(target.gripper, target.opening)
    }

    const start = this.context.episode()
    const deadline = start.steps + maxSteps * CONTROL_STEPS_PER_STEP
    let closest = Infinity
    let closestAt = start.steps
    let straightest = Infinity
    let straightestAt = start.steps
    let reason = 'requested_step_budget'
    const measure = () => targets.map((target) => this.arrival(target, positionTolerance, orientationTolerance))
    // Kept from the last pass before anything ended the call, so that an episode that has already
    // reset under the hand does not get measured as if it were the one that was being worked on.
    let arrivals = measure()
    for (;;) {
      const now = this.context.episode()
      if (now.serial !== start.serial || now.endedBy !== null) {
        // The episode is over, whether the scene holds it or has already started another. Where
        // it holds the last frame, the hand is measured there, not one frame before the end.
        if (now.endedBy !== null) arrivals = measure()
        this.context.pause()
        reason = 'native_end'
        break
      }
      // Someone paused the simulation under the call: say so, rather than wait out its timeout.
      if (!now.running) {
        reason = 'paused'
        break
      }
      if (guard.generation !== this.generation) {
        reason = 'aborted'
        break
      }
      arrivals = measure()
      const worst = Math.max(...arrivals.map((arrival) => arrival.position_error_m))
      const wildest = Math.max(...arrivals.map((arrival) => arrival.orientation_error_rad))
      if (worst < closest - STALL_M) {
        closest = worst
        closestAt = now.steps
      }
      if (wildest < straightest - STALL_RAD) {
        straightest = wildest
        straightestAt = now.steps
      }
      // The call is over once the hand is there and the gripper, if it was asked, has its opening:
      // a close that returns before the jaws have shut would hand back a hand holding nothing.
      if (arrivals.every((arrival) => arrival.pose_reached && arrival.opening !== 'pending')) {
        reason = 'pose_reached'
        break
      }
      if (
        Math.min(now.steps - closestAt, now.steps - straightestAt) >= STALL_S / now.controlDt
      ) {
        reason = 'stalled'
        break
      }
      if (now.steps >= deadline) break
      if (performance.now() > guard.until) {
        reason = 'call_timeout'
        break
      }
      await this.context.nextFrame()
    }
    const end = this.context.episode()
    const poseReached = arrivals.every((arrival) => arrival.pose_reached)
    const openingsAsked = targets.some((target) => target.opening !== null)
    const openingsReached = arrivals.every((arrival) => arrival.opening !== 'pending')
    const steps = Math.min(maxSteps, Math.max(0, Math.ceil((end.steps - start.steps) / CONTROL_STEPS_PER_STEP)))
    const arms: Records = {}
    targets.forEach((target, index) => {
      const arrival = arrivals[index]
      if (!arrival) return
      const measured = target.arm.opening()
      arms[target.name] = {
        pose_reached: arrival.pose_reached,
        actual_pose: [...target.arm.actual().point.map(round), ...eulerXyz(target.arm.actualRotation(), 0).map(round)],
        target_position: rounded(target.position),
        execution_target_position: rounded(target.sent),
        position_error_m: arrival.position_error_m,
        orientation_error_rad: arrival.orientation_error_rad,
        position_tolerance_m: positionTolerance,
        orientation_tolerance_rad: orientationTolerance,
        opening_reached: arrival.opening === 'not_requested' ? null : arrival.opening !== 'pending',
        opening_status: arrival.opening,
        actual_gripper: round(measured),
        target_gripper: target.opening,
        gripper_command_submitted: target.opening !== null,
        /** What the jaws hold, as the simulation knows it; null when nothing. */
        held: target.arm.held,
      }
    })
    return {
      feedback: {
        step_s: TOOL_STEP_S,
        stop_reason: reason,
        pose_reached: poseReached,
        targets_reached: poseReached && (openingsAsked ? openingsReached : null),
        steps_executed: steps,
        executed_native_steps: end.steps - start.steps,
        no_execution: false,
        arms,
      },
    }
  }

  /** A call that moves something needs a simulation that is running; a paused one would only make it wait. */
  private needsMotion(): void {
    const episode = this.context.episode()
    if (episode.endedBy !== null) throw new Rejected(`这一回合已由「${episode.endedBy}」结束：要先重置，才能再动`)
    if (!episode.running) throw new Rejected('仿真是暂停的：要先让它继续，才能再动')
  }

  /** One target checked and brought to what the arm can be asked for. */
  private plan(value: unknown, index: number): Target {
    const where = `targets[${index}]`
    if (!value || typeof value !== 'object') throw new Rejected(`${where} 应是一个对象`)
    const target = value as Records
    const name = String(target.arm)
    const spec = this.context.rua?.arms[name]
    if (!spec || spec.kind !== 'ik' || !spec.gripper) throw new Rejected(`没有名为「${name}」的机械臂`)
    const arm = this.context.arm(spec.command)
    if (target.gripper_opening_m !== undefined) {
      throw new Rejected('这个场景的夹爪没有标定开口距离：请用 0–1 的归一化开度 gripper')
    }
    let opening: number | null = null
    if (target.gripper !== undefined && target.gripper !== null) {
      opening = Number(target.gripper)
      if (!(opening >= 0 && opening <= 1)) throw new Rejected(`${where}.gripper 应是 0–1 的开度，0 为合上`)
    }
    const { position, angles } = poseOf(target.pose, `${where}.pose`)
    // The goal is clipped to the arm's reach, and said to be: an error against the request stays an error.
    const local = arm.toLocal(position)
    const sent = [0, 1, 2].map((k) => {
      const [low, high] = this.context.limits(`${spec.command}:${['x', 'y', 'z'][k] ?? ''}`)
      return Math.min(high, Math.max(low, local[k] ?? 0))
    }) as Vec3
    const planned: Target = { name, arm, gripper: spec.gripper, position, axis: xAxisOf(angles), opening, sent }
    planned.sent = arm.toWorld(sent)
    return planned
  }

  /**
   * The tool pitch, in degrees down from level, nearest to the direction the target's x-axis asks
   * for. The arm tilts its tool in the vertical plane through its base and the goal, so what is
   * matched is the direction's share along that plane; whatever points across it is left over.
   */
  private pitchOf(target: Target): number {
    const [low, high] = this.context.limits(`${this.commandOf(target)}:pitch`)
    const local = target.arm.toLocal(target.sent)
    const bearing = Math.atan2(local[1] ?? 0, local[0] ?? 0)
    const [x, y, z] = target.arm.toLocalDirection(target.axis)
    const along = (x ?? 0) * Math.cos(bearing) + (y ?? 0) * Math.sin(bearing)
    return Math.min(high, Math.max(low, Math.atan2(-(z ?? 0), along) * RAD))
  }

  private commandOf(target: Target): string {
    return String(this.context.rua?.arms[target.name]?.command)
  }

  /** How far the hand is from one target, and whether that is within the tolerances. */
  private arrival(target: Target, positionTolerance: number, orientationTolerance: number): Arrival {
    const actual = target.arm.actual()
    const positionError = norm(sub(actual.point, target.position))
    const orientationError = Math.acos(Math.min(1, Math.max(-1, dot(actual.axis, target.axis))))
    const poseReached = positionError <= positionTolerance && orientationError <= orientationTolerance
    // A close is answered by holding something, at whatever opening that leaves the jaws: to wait
    // for them to shut further would be to wait for them to crush it.
    const opening = target.arm.opening()
    const closingOnSomething =
      target.opening !== null && target.opening < CLOSING_BELOW && opening < CLOSING_BELOW && target.arm.held !== null
    const status: Opening =
      target.opening === null
        ? 'not_requested'
        : closingOnSomething
          ? 'holding'
          : Math.abs(opening - target.opening) <= OPENING_TOLERANCE
            ? 'reached'
            : 'pending'
    return {
      pose_reached: poseReached,
      position_error_m: round(positionError),
      orientation_error_rad: round(orientationError),
      opening: status,
    }
  }

  // -- hold, capture_scene, finish -----------------------------------------------------------------

  /** Keeps everything as it is while the simulation runs on for the steps asked. */
  private async hold(args: Records, guard: Guard): Promise<{ feedback: Records }> {
    const steps = whole(args, 'steps', 1, 1, MAX_HOLD_STEPS)
    this.needsMotion()
    const start = this.context.episode()
    const deadline = start.steps + steps * CONTROL_STEPS_PER_STEP
    let reason = 'requested_step_budget'
    for (;;) {
      const now = this.context.episode()
      if (now.serial !== start.serial || now.endedBy !== null) {
        this.context.pause()
        reason = 'native_end'
        break
      }
      // Someone paused the simulation under the call: say so, rather than wait out its timeout.
      if (!now.running) {
        reason = 'paused'
        break
      }
      if (guard.generation !== this.generation) {
        reason = 'aborted'
        break
      }
      if (now.steps >= deadline) break
      if (performance.now() > guard.until) {
        reason = 'call_timeout'
        break
      }
      await this.context.nextFrame()
    }
    const end = this.context.episode()
    return {
      feedback: {
        step_s: TOOL_STEP_S,
        stop_reason: reason,
        steps_executed: Math.min(steps, Math.max(0, Math.ceil((end.steps - start.steps) / CONTROL_STEPS_PER_STEP))),
        executed_native_steps: end.steps - start.steps,
        // Steps ran, though nothing was commanded: a hold keeps the gripper's order as it was.
        no_execution: false,
        commands_submitted: false,
      },
    }
  }

  private async capture(args: Records): Promise<{ feedback: Records }> {
    // The viewport is the one camera; it is not advanced for the picture.
    const asked = args.cameras
    if (Array.isArray(asked) && asked.length > 0 && !asked.includes('viewport')) {
      throw new Rejected('这个场景只有 viewport 一个视角')
    }
    return { feedback: { cameras: [{ name: 'viewport', image: await this.context.capture() }] } }
  }

  private finish(args: Records): { feedback: Records } {
    const status = String(args.status)
    if (!FINISH_STATUSES.includes(status)) {
      throw new Rejected(`status 应是 ${FINISH_STATUSES.join('、')} 之一`)
    }
    const summary = typeof args.summary === 'string' ? args.summary.trim() : ''
    if (!summary) throw new Rejected('finish 需要 summary：用一句话说明做到了什么、凭什么判断')
    // A finish that follows the end of an episode speaks of that episode, where the scene has
    // already begun the next and it has not moved yet: the claim is not the new episode's.
    const episode = this.context.episode()
    const previous = episode.previous
    const about =
      previous && previous.episode === episode.number - 1 && episode.steps <= FRESH_STEPS
        ? previous.episode
        : episode.number
    this.claim = { episode: about, status, summary }
    return {
      feedback: {
        status,
        summary,
        episode: about,
        // Whether the task succeeded is the scene's to say, by its own end conditions.
        task_success: null,
      },
    }
  }

  // -- what every result carries -------------------------------------------------------------------

  private state(): Records {
    const episode = this.context.episode()
    const arms: Records = {}
    for (const [name, spec] of Object.entries(this.context.rua?.arms ?? {})) {
      if (spec.kind !== 'ik' || !spec.gripper) continue
      const arm = this.context.arm(spec.command)
      arms[name] = {
        pose: [...arm.actual().point.map(round), ...eulerXyz(arm.actualRotation(), 0).map(round)],
        gripper: round(arm.opening()),
        gripper_command: round(this.context.current(spec.gripper)),
        held: arm.held,
      }
    }
    return {
      episode: episode.number,
      native_steps: episode.steps,
      ended: episode.endedBy !== null,
      terminated_by: episode.endedBy,
      step_s: TOOL_STEP_S,
      arms,
      objects: Object.fromEntries(Object.entries(this.context.objects()).map(([name, at]) => [name, rounded(at)])),
    }
  }

  private remainingSteps(): number | null {
    const episode = this.context.episode()
    if (episode.lengthS === null) return null
    return Math.max(0, Math.round((episode.lengthS - episode.steps * episode.controlDt) / TOOL_STEP_S))
  }
}

