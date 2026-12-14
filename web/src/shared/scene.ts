/**
 * A scene as `/api/sim/scenes` lists it: mjswan's document (what the engine loads) resolved
 * together with RoboOH's own `robooh.json` (what the scene is for). The backend's
 * `sim/models.py` is the definition; this mirrors the fields the front end reads.
 */

export type PolicyRole = 'policy' | 'manual' | 'none'

export interface PolicyMeta {
  id: string
  name: string
  summary: string
  /** What the network takes in and puts out: obs/act dims, order, control rate. */
  contract: Record<string, unknown>
  /** Where it came from and under which licence it is redistributed. */
  source: Record<string, unknown>
  /** "policy" controls; "manual" passes a person's input through; "none" applies no force. */
  role: PolicyRole
}

/** A key that drives one command input while it is held. */
export interface ControlBinding {
  /** `KeyboardEvent.code`, e.g. "ArrowLeft" or "KeyA". */
  key: string
  label: string
  /** `"<group>:<input>"`. */
  command: string
  value: number
}

export interface PushSpec {
  command: string
  value: number
  /** How long the command is held, in seconds. */
  hold_s: number
  label: string
  /** "alternate" flips the sign on every press; "fixed" always pushes the same way. */
  direction: 'alternate' | 'fixed'
}

export interface DemoSpec {
  interval_s: number
  command: string
  /** The values it cycles through. */
  values: number[]
}

export interface RecordSpec {
  fps: number
  obs_names: string[]
  action_names: string[]
  command_group: string
  /** What is stored as the action when a person records: their commands, or the policy's output. */
  action_source: 'command' | 'policy'
  default_task: string
  /** How "one-click sample data" is produced, when the scene offers it. */
  synthetic?: {
    /** The policy that demonstrates. */
    policy_id: string
    action_source: 'command' | 'policy'
    /** Seconds an episode may run before it is closed as complete. */
    max_seconds: number
    /** How the demonstrating policy is nudged so episodes differ: a command and its range. */
    vary?: { command: string; range: [number, number]; every_s: number }
    task: string
  }
}

/** One thing a dialogue agent's `move` can address (RUA's `targets[].arm`). */
export interface RuaArm {
  /** The joint that moves along `axes`; a policy joint's name. */
  joint: string
  /** Which pose coordinates this arm uses: ["x"] for a rail, x, y and z for an arm. */
  axes: string[]
  /** The command input that carries the target, per axis position. */
  command: string
  /** [min, max] the target is clamped to. */
  range: [number, number]
}

export interface RuaBinding {
  summary: string
  arms: Record<string, RuaArm>
}

export interface SceneMeta {
  id: string
  project_id: string
  name: string
  description: string
  /** 入门 / RL 运控 / 操作臂 / 纯物理 … */
  category: string
  robot: string | null
  source: Record<string, unknown>
  license: string | null
  tutorial: string | null
  policies: PolicyMeta[]
  default_policy: string | null
  manual_policy: string | null
  controls: ControlBinding[]
  push: PushSpec | null
  demo: DemoSpec | null
  reset: { summary: string } | null
  /** Termination term name → what it is called on screen. */
  terminations: Record<string, string>
  rua: RuaBinding | null
  collectible: boolean
  evaluable: boolean
  control_hz: number | null
  record: RecordSpec | null

  // Added by the backend when it flattens the bundles:
  scene_key: string
  build_id: string
  build_name: string
  kind: 'builtin' | 'manifest' | 'mjswan'
  url: string
  control_dt: number | null
}

export interface SimBuild {
  id: string
  name: string
  kind: 'builtin' | 'manifest' | 'mjswan'
  description: string
  source: Record<string, unknown>
  spec_version: string
  scenes: Omit<SceneMeta, 'scene_key' | 'build_id' | 'build_name' | 'kind' | 'url' | 'control_dt'>[]
}
