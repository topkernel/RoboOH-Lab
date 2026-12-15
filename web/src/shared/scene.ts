/**
 * A scene as `/api/sim/scenes` lists it: mjswan's document (what the engine loads) resolved
 * together with RoboSim's own `RoboSim.json` (what the scene is for). The backend's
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

/** What one key does to one command input. */
export interface ControlBinding {
  /** `KeyboardEvent.code`, e.g. "ArrowLeft" or "KeyA". */
  key: string
  label: string
  /** `"<group>:<input>"`. */
  command: string
  /** Held down, the input stays at this value. */
  value: number
  /** Held down, the input moves on by `rate` units a second instead: 0.1 for an arm's reach in metres. */
  jog?: { rate: number } | null
  /** Each press moves the input to the next of these, round: [closed, open] for a gripper. */
  toggle?: { values: number[] } | null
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

/** A demonstration the Sim Host performs itself, task by task (see sim-host/scripts.ts). */
export interface TaskDemo {
  script: string
  label: string
}

/** A demonstration that steps one command input through values, back and forth. */
export interface CycleDemo {
  interval_s: number
  command: string
  /** The values it cycles through. */
  values: number[]
}

export type DemoSpec = TaskDemo | CycleDemo

export interface RecordSpec {
  fps: number
  obs_names: string[]
  action_names: string[]
  command_group: string
  /**
   * What is stored as the action when a person records: their commands, the policy's output, or
   * "ctrl", the servos' targets, as for a teleoperated arm.
   */
  action_source: 'command' | 'policy' | 'ctrl'
  /** With "ctrl": the actuators whose targets are stored, in order. */
  action_actuators?: string[]
  default_task: string
  /** How "one-click sample data" is produced, when the scene offers it. */
  synthetic?: {
    /** The policy that demonstrates, or the script that does. */
    policy_id?: string
    script?: string
    action_source?: 'command' | 'policy' | 'ctrl'
    /** How many episodes a script makes. */
    episodes?: number
    /** Seconds an episode may run before it is closed as complete. */
    max_seconds?: number
    /** How the demonstrating policy is nudged so episodes differ: a command and its range. */
    vary?: { command: string; range: [number, number]; every_s: number }
    task: string
  }
}

/**
 * One thing a dialogue agent's `move` can address (RUA's `targets[].arm`). A thing on joints has
 * `joint`, `axes` and one `range`; an arm driven through `RoboSim_ik` has `kind: "ik"`, a `range`
 * for each of x, y, z and the tool's pitch, and the `gripper` input that opens and closes it.
 */
export interface RuaArm {
  joint?: string
  /** Which pose coordinates this thing uses: ["x"] for a rail, x, y and z for an arm. */
  axes?: string[]
  /** The command group whose inputs carry the target. */
  command: string
  range: [number, number] | Record<string, [number, number]>
  kind?: 'ik'
  /** `"<group>:<input>"`, 0 closed … 1 open. */
  gripper?: string
  site?: string
}

export interface RuaBinding {
  summary: string
  arms: Record<string, RuaArm>
}

/** Where a scene sits in the course and in the field; the backend's `classification`. */
export interface SceneClassification {
  /** The lessons of the course, 1–15, that use this scene. */
  lessons: number[]
  /** Ids the page has names for (`PARADIGMS` in app/course.ts): rule, rl, il, vla, wam, agent, rua. */
  paradigms: string[]
  body: { id: string; name: string }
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
  reset: { summary: string; note?: string } | null
  /** Termination term name → what it is called on screen. */
  terminations: Record<string, string>
  rua: RuaBinding | null
  /** What the scene leaves out of the physics, in words, to be shown beside the view. */
  simplifications: string[]
  collectible: boolean
  evaluable: boolean
  control_hz: number | null
  record: RecordSpec | null
  classification: SceneClassification | null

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
