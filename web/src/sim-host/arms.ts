/**
 * The arm scenes' terms: where a body is, when a task is done, where things start.
 *
 * The backend composes these scenes (`sim/so101.py`, `sim/arm_scenes.py`) and names these
 * terms in their manifests. They follow mjswan's term protocols the way the terms in
 * `plugins.ts` do; the arm's own command, which does the work, is in `ik.ts`.
 */

import {
  findJoint,
  random,
  requireNamed,
  strings,
  tap,
  tracker,
  type MjData,
  type MjModel,
  type PolicyState,
  type ResetContext,
  type Runner,
} from './plugins'
import { at, norm, quaternion, sub, triple, vec3, type Vec3 } from './spatial'

type Records = Record<string, unknown>

// ── observations --------------------------------------------------------------------------------

/**
 * `RoboSim_body_state` — where bodies and sites are, for a policy to see what is not a joint.
 *
 *   { "name": "RoboSim_body_state", "bodies": ["cube"], "sites": ["goal"] }
 *
 * Each body gives its position (all three; the first two with `"pos": "xy"`; none with
 * `"pos": false`), then either `"quat": true` or `"yaw": true` if asked for; each site gives
 * its position. This term records nothing: `RoboSim_joint_state` does, once per step.
 */
export class BodyStateObservation {
  readonly size: number
  private readonly data: MjData
  private readonly bodies: number[]
  private readonly sites: number[]
  private readonly positionWidth: number
  private readonly extraWidth: number

  constructor(runner: Runner, config: Records) {
    const context = runner.getContext()
    const model = context?.mjModel
    if (!model || !context?.mjData) throw new Error('RoboSim_body_state：构造时拿不到 MuJoCo 模型')
    this.data = context.mjData
    const position = config.pos ?? true
    this.positionWidth = position === true ? 3 : position === 'xy' ? 2 : 0
    if (config.quat && config.yaw) throw new Error('RoboSim_body_state：quat 与 yaw 只能要一个')
    this.extraWidth = config.quat ? 4 : config.yaw ? 1 : 0
    this.bodies = strings(config.bodies).map((name) =>
      requireNamed(model, model.name_bodyadr, model.nbody, name, '刚体'),
    )
    this.sites = strings(config.sites).map((name) =>
      requireNamed(model, model.name_siteadr, model.nsite, name, '站点'),
    )
    this.size = this.bodies.length * (this.positionWidth + this.extraWidth) + 3 * this.sites.length
  }

  compute(_state: PolicyState): Float32Array {
    const out: number[] = []
    for (const body of this.bodies) {
      if (this.positionWidth > 0) out.push(at(this.data.xpos, 3 * body), at(this.data.xpos, 3 * body + 1))
      if (this.positionWidth === 3) out.push(at(this.data.xpos, 3 * body + 2))
      if (this.extraWidth === 4) out.push(...quaternion(this.data.xmat, 9 * body))
      else if (this.extraWidth === 1) {
        out.push(Math.atan2(at(this.data.xmat, 9 * body + 3), at(this.data.xmat, 9 * body)))
      }
    }
    for (const site of this.sites) out.push(...vec3(this.data.site_xpos, 3 * site))
    // It runs after the joint-state term, which has already noted this step: this is the rest of
    // what the policy is shown, kept for whoever wants the whole observation.
    tap.noteLate(out)
    return Float32Array.from(out)
  }
}

// ── terminations --------------------------------------------------------------------------------

/** Whether the jaw a term names in `release_joint` is open past `release_above`. */
function released(model: MjModel, data: MjData, params: Records, term: string): boolean {
  if (typeof params.release_joint !== 'string') return true
  const joint = findJoint(model, params.release_joint)
  if (joint < 0) throw new Error(`${term}：模型里没有关节「${params.release_joint}」`)
  return (data.qpos[model.jnt_qposadr[joint] ?? 0] ?? 0) > Number(params.release_above)
}

/** A termination that ends the episode when `satisfied()` says so, reporting the firing. */
abstract class Condition {
  protected readonly model: MjModel
  protected readonly data: MjData
  private readonly params: Records
  private readonly term: string

  constructor(runner: Runner, config: { name: string; params?: Records }, what: string) {
    const context = runner.getContext()
    if (!context?.mjModel || !context.mjData) throw new Error(`${what}：构造时拿不到模型`)
    this.model = context.mjModel
    this.data = context.mjData
    this.term = config.name
    this.params = config.params ?? {}
  }

  evaluate(_state: PolicyState): boolean {
    if (!this.satisfied() || !released(this.model, this.data, this.params, this.term)) return false
    tracker.noteFired(this.term, tap.latest?.jointPos ?? [])
    return true
  }

  protected abstract satisfied(): boolean
}

/**
 * `RoboSim_at_site` — the episode ends once a body rests within `radius` of a site, released.
 *
 *   { "name": "RoboSim_at_site", "params": { "body": "cube", "site": "goal", "radius": 0.05,
 *     "release_joint": "gripper", "release_above": 0.9 } }
 *
 * Requiring the open jaw is what makes it "put down" rather than "carried over the goal".
 */
export class AtSiteTermination extends Condition {
  private readonly body: number
  private readonly site: number
  private readonly radius: number

  constructor(runner: Runner, config: { name: string; params?: Records }) {
    super(runner, config, 'RoboSim_at_site')
    const params = config.params ?? {}
    this.body = requireNamed(this.model, this.model.name_bodyadr, this.model.nbody, params.body, '刚体')
    this.site = requireNamed(this.model, this.model.name_siteadr, this.model.nsite, params.site, '站点')
    this.radius = Number(params.radius)
    if (!(this.radius > 0)) throw new Error('RoboSim_at_site：params.radius 必须是正数')
  }

  protected satisfied(): boolean {
    return norm(sub(vec3(this.data.xpos, 3 * this.body), vec3(this.data.site_xpos, 3 * this.site))) < this.radius
  }
}

/**
 * `RoboSim_joint_window` — the episode ends once every named joint lies within [min, max], released.
 *
 *   { "name": "RoboSim_joint_window", "params": { "joints": ["fold_1", "fold_2"],
 *     "min": -3.6, "max": -2.7, "release_joint": "left_gripper", "release_above": 0.9 } }
 */
export class JointWindowTermination extends Condition {
  private readonly addresses: number[]
  private readonly min: number
  private readonly max: number

  constructor(runner: Runner, config: { name: string; params?: Records }) {
    super(runner, config, 'RoboSim_joint_window')
    const params = config.params ?? {}
    this.min = Number(params.min)
    this.max = Number(params.max)
    this.addresses = strings(params.joints).map((name) => {
      const joint = findJoint(this.model, name)
      if (joint < 0) throw new Error(`RoboSim_joint_window：模型里没有关节「${name}」`)
      return this.model.jnt_qposadr[joint] ?? 0
    })
    if (this.addresses.length === 0 || !(this.min <= this.max)) {
      throw new Error('RoboSim_joint_window：params 需要 joints，以及 min ≤ max')
    }
  }

  protected satisfied(): boolean {
    return this.addresses.every((address) => {
      const value = this.data.qpos[address] ?? 0
      return value >= this.min && value <= this.max
    })
  }
}

// ── events --------------------------------------------------------------------------------------

interface FreeStart {
  position: Vec3
  /** How far the first two coordinates may stray: `[low, high]` for x, then for y. */
  spread: [[number, number], [number, number]]
  yaw: [number, number]
}

const DEG = Math.PI / 180

/** A `[low, high]` pair as written in a config, or `[0, 0]` when it is not one. */
function pair(value: unknown): [number, number] {
  const list = Array.isArray(value) ? value.map(Number) : []
  const ok = list.length === 2 && list.every((entry) => Number.isFinite(entry))
  return ok ? (list as [number, number]) : [0, 0]
}

/**
 * `RoboSim_reset_free` — at every episode start, put a free-floating thing back, a little
 * differently each time.
 *
 *   { "name": "RoboSim_reset_free",
 *     "params": { "cube": { "pos": [0.2, -0.05, -0.26], "xy": [[-0.03, 0.03], [-0.04, 0.04]],
 *                          "yaw_deg": [-180, 180] } } }
 *
 * `pos` is where it goes, `xy` how far each of the first two coordinates may stray, `yaw_deg`
 * how it may be turned about the vertical. It lands level and at rest. Runs where the engine
 * already resets, beside `RoboSim_reset_joints`, which is the term reporting the episode's start.
 */
export class ResetFreeEvent {
  private readonly starts: [name: string, start: FreeStart][] = []

  constructor(config: { params?: Records }) {
    for (const [name, value] of Object.entries(config.params ?? {})) {
      const spec = (value ?? {}) as Records
      const spread = Array.isArray(spec.xy) ? spec.xy : []
      this.starts.push([
        name,
        {
          position: triple(spec.pos, `RoboSim_reset_free：${name}.pos`),
          spread: [pair(spread[0]), pair(spread[1])],
          yaw: pair(spec.yaw_deg),
        },
      ])
    }
    if (this.starts.length === 0) throw new Error('RoboSim_reset_free：params 里没有要复位的自由关节')
  }

  onReset(context: ResetContext): void {
    const { mjModel, mjData } = context
    if (!mjModel || !mjData) throw new Error('RoboSim_reset_free：重置时拿不到 MuJoCo 模型')
    const draw = ([low, high]: [number, number]): number => low + random.next() * (high - low)
    for (const [name, start] of this.starts) {
      const joint = findJoint(mjModel, name)
      if (joint < 0) throw new Error(`RoboSim_reset_free：模型里没有关节「${name}」`)
      const address = mjModel.jnt_qposadr[joint] ?? 0
      const velocity = mjModel.jnt_dofadr[joint] ?? 0
      const yaw = DEG * draw(start.yaw)
      mjData.qpos[address] = start.position[0] + draw(start.spread[0])
      mjData.qpos[address + 1] = start.position[1] + draw(start.spread[1])
      mjData.qpos[address + 2] = start.position[2]
      mjData.qpos[address + 3] = Math.cos(yaw / 2)
      mjData.qpos[address + 4] = 0
      mjData.qpos[address + 5] = 0
      mjData.qpos[address + 6] = Math.sin(yaw / 2)
      for (let k = 0; k < 6; k++) mjData.qvel[velocity + k] = 0
    }
  }
}

/** What an arm scene's manifest may name, beside the terms every scene has in `plugins`. */
export const armPlugins = {
  observations: { RoboSim_body_state: BodyStateObservation },
  terminations: { RoboSim_at_site: AtSiteTermination, RoboSim_joint_window: JointWindowTermination },
  events: { RoboSim_reset_free: ResetFreeEvent },
}
