/**
 * Messages between the main app, the Sim Host and the backend (design §5.10).
 *
 * One set of shapes serves both transports: the main app talks to the Sim Host over
 * `postMessage`, and the backend talks to it over the `/ws/sim` WebSocket. The Sim Host
 * accepts the same inbound message from either, so a control can be moved from one path to
 * the other without a translation layer.
 *
 * Who sends what:
 *   - the app (postMessage):  load, command, play/pause/reset, push, demo, internals, thumbnail, hello
 *   - the backend (WebSocket): tool_call, eval_start, record_start … plus any of the above
 *   - the Sim Host: everything else, mirrored to both so each side can show it
 */

import type { SceneMeta } from './scene'

/** What a Sim Host can do *for the scene it has loaded*. The UI trusts only this list. */
export type SimFeature =
  | 'keyboard' // the scene declares key → command bindings
  | 'push' // the scene declares a one-shot disturbance
  | 'policy' // the scene has at least one controlling policy
  | 'policy_off' // a physics-only run is possible
  | 'state' // joint-state telemetry (the RoboSim observation term is in the MDP)
  | 'episodes' // episode ends are reported (the MDP has terminations)
  | 'demo' // the scene declares a scripted demonstration
  | 'record' // episodes can be recorded (state + commands, optionally viewport images)
  | 'eval' // policies can be evaluated (a policy plus reported episode ends)
  | 'rua_move' // RUA `move` is executed here (the scene declares what "arms" it has)
  | 'rua_hold' // RUA `hold` is executed here
  | 'rua_capture_scene' // RUA `capture_scene` is executed here
  | 'rua_finish' // RUA `finish` is accepted here

/** One command input a person or an agent can set: an mjswan `"<group>:<input>"` id. */
export interface CommandInfo {
  id: string
  label: string
  min: number
  max: number
  step: number
  value: number
}

export interface TerminationInfo {
  /** The MDP's term name, as a result's `terminated_by` reports it. */
  name: string
  /** What it is called on screen: "杆子倾倒". */
  label: string
}

/** A person's own policy, as the file they picked: its bytes go in place of the scene's. */
export interface PolicyFile {
  /** The file's name, as the page shows it. */
  name: string
  bytes: ArrayBuffer
}

/** A scene bundle as the file a person picked it as: a zip of its folder, unpacked by the Sim Host. */
export interface BundleFile {
  /** The file's name. It names the bundle where the zip has no folder of its own around everything. */
  name: string
  bytes: ArrayBuffer
}

/** A bundle's own account of itself — its `RoboSim.json` — as the scene in the viewport runs on it. */
export interface BundleAccount {
  name: string
  description: string
  scenes: SceneMeta[]
}

/** What a person's own model declares of itself, as a panel shows it. */
export interface OwnPolicy {
  name: string
  /** File size in bytes. */
  size: number
  /** The policy of the scene it displaced, by name; null when the scene ran without one. */
  replaces: string | null
  /** Its inputs and outputs as the file declares them, one line each: `obs: float32 [1, 411]`. */
  signature: { inputs: string[]; outputs: string[] }
  /** A dimension the model leaves open, whose length is only known once the model runs. */
  open: boolean
}

/** Where a description file of a scene bundle lives. */
export type FileWhere =
  | { kind: 'manifest' }
  | { kind: 'meta' }
  | {
      kind: 'archive'
      /** The archive's path in the bundle: `robosim/cartpole/scene.mjz`. */
      archive: string
      /** The file's name inside the archive: `scene.xml`. */
      entry: string
    }

/**
 * A scene bundle's description files as a person changed them: whole files, as text. Only
 * what was changed is here; everything else is as the bundle was published with.
 */
export interface BundleEdits {
  /** `manifest.json`. */
  manifest?: string
  /** `RoboSim.json`. */
  meta?: string
  /** Text files replaced — or added — inside a scene's archive, by the archive's path in the bundle. */
  archives?: Record<string, Record<string, string>>
}

/** One file's new text; null puts the file back as the bundle was published with. */
export interface FileEdit {
  where: FileWhere
  text: string | null
}

/** Everything a bench needs to draw its controls for the scene now in the viewport. */
export interface LoadedInfo {
  scene_key: string
  build_id: string
  project_id: string
  scene_id: string
  policy_id: string | null
  /** The scene's own policy by name; a person's own model as `本地 · <file>`. */
  policy_name: string | null
  policy_role: 'policy' | 'manual' | 'none' | null
  /** The person's own model running in place of the scene's policy, when one is. */
  policy_file: OwnPolicy | null
  features: SimFeature[]
  contract: Record<string, unknown>
  obs_dim: number | null
  act_dim: number
  control_hz: number
  /** How the policy is run: always the WASM build of ONNX Runtime in the browser. */
  backend: 'wasm'
  joint_names: string[]
  commands: CommandInfo[]
  terminations: TerminationInfo[]
  reset_summary: string | null
  /** The description files the scene runs on that a person changed, by name; empty as published. */
  edits: string[]
  /**
   * The bundle's own account of itself, as the scene runs on it; null where it has none. A
   * bundle opened from a person's files is in no list of scenes: a page shows it from this.
   */
  bundle: BundleAccount | null
  /** The bundle came from a person's own files, opened in this page: it is kept for as long as the page lives. */
  local: boolean
}

/** One control step, as the RoboSim observation term saw it. */
export interface TapFrame {
  tick: number
  /** Simulation seconds since the episode began (MuJoCo resets its clock with the data). */
  time: number
  /** The policy joints' positions and velocities, in the policy's order. */
  jointPos: number[]
  jointVel: number[]
  /** The whole model's state: every joint, a free joint's root pose first. */
  qpos: number[]
  qvel: number[]
  ctrl: number[]
  /** What the policy was given at this step. */
  obs: number[]
  /** The command vector of the scene's command group. */
  command: number[]
  /** The policy's output that this step applied. */
  action: number[]
}

/** Throttled telemetry (about 10 Hz). */
export interface SimState {
  phase: 'running' | 'paused'
  loading: boolean
  policy_id: string | null
  /** The person's own model running in place of that policy, by file name; null when the scene's own runs. */
  policy_file: string | null
  episode: number
  /** Seconds since the episode began. */
  episode_time: number
  /** Control steps since the episode began. */
  episode_steps: number
  joint_pos: number[]
  joint_vel: number[]
  command: Record<string, number>
  action: number[]
  /** Rendered frames per second. */
  fps: number
  /** Simulation seconds per wall-clock second over the last window; 1 = real time. */
  real_time_factor: number
  /** Which terminations hold right now. */
  active_terminations: string[]
  /**
   * The termination that ended this episode, which stays on its last frame until a reset;
   * null while the episode goes on.
   */
  frozen_by: string | null
  /** Whether the scene's built-in demonstration is switched on; off again from a load. */
  demo: boolean
}

export interface EpisodeResult {
  episode: number
  steps: number
  duration_s: number
  /** The termination term's name, or null when the episode ran to its step limit. */
  terminated_by: string | null
  label: string | null
  /** True when no termination fired before the step limit. */
  survived: boolean
  /** How far the tracked value got from its limit, for a quick reading of "how close". */
  final_joint_pos: number[]
}

export interface EpisodeEnd extends EpisodeResult {
  policy_id: string | null
  /** The person's own model that ran, by file name; null when the scene's policy did. */
  policy_file: string | null
  /** The changed description files the episode ran on, as `loaded` named them; empty as published. */
  edits: string[]
}

/** A recorded episode in RoboSim's raw layout (design §5.11): parallel arrays, one entry per frame. */
export interface RecordedEpisode {
  dataset_id: string
  episode_index: number
  task: string
  fps: number
  steps: number
  obs_state: number[][]
  actions: number[][]
  commands: number[][]
  /** Wall-clock offset of each frame from the episode's first frame, in ms. */
  timestamps: number[]
  /** JPEG data URLs of the viewport, in order; empty when images were off. */
  images: string[]
  terminated_by: string | null
  source: 'sim'
}

/** ─── inbound: main app or backend → Sim Host ─────────────────────────────────────────── */

interface Correlated {
  /** Echoed on the reply, so a caller can match it. */
  request_id?: string
}

export type ToHost =
  | (Correlated & { type: 'hello' })
  | (Correlated & {
    type: 'load'
    build_id: string
    /** Null selects the document's default project and its first scene. */
    project_id: string | null
    scene_id: string | null
    /** A policy id. Left out: the scene's own default policy. Null: the scene without one, physics only. */
    policy_id?: string | null
    /** Base path the bundle is served under; left out, the site's own `sim/<build_id>/` under the app's. */
    base_path?: string
    /** Seeds the scene's reset randomisation, so a run can be repeated. */
    seed?: number
    /**
     * A person's own ONNX model to run in the scene's policy slot instead of the one asked for.
     * The host checks what the file declares against the slot before it is trusted with it.
     */
    policy_file?: PolicyFile
    /**
     * A bundle from a person's own files, to load the scene from: its bytes are unpacked by the
     * host and kept for as long as the page lives. The bundle is named as its zip names itself
     * — the folder around everything, else the file — and that name is its `build_id` from then
     * on, in later messages too. `build_id` itself is not read where this is given.
     */
    bundle_file?: BundleFile
    /**
     * Description files to load the scene with. Left out: the changes kept in this browser
     * for the bundle, if any. Null: none, and the kept ones are forgotten. Given: these
     * replace the kept ones, and are kept.
     */
    edits?: BundleEdits | null
  })
  | (Correlated & { type: 'command'; command: string; value: number })
  | (Correlated & { type: 'play' })
  | (Correlated & { type: 'pause' })
  | (Correlated & { type: 'reset' })
  | (Correlated & { type: 'push'; direction?: 1 | -1 })
  | (Correlated & { type: 'demo'; enabled: boolean })
  /** Opens or closes the panel over the viewport that shows what goes on under it. */
  | (Correlated & { type: 'internals'; open: boolean })
  | (Correlated & { type: 'thumbnail' })
  | (Correlated & {
    type: 'eval_start'
    evaluation_id: string
    episodes: number
    /** Control steps an episode may run before it counts as survived. */
    max_steps: number
    policy_id: string | null
    seed?: number
  })
  | (Correlated & { type: 'eval_cancel'; evaluation_id: string })
  | (Correlated & {
    type: 'record_start'
    dataset_id: string
    episode_index: number
    task: string
    /** Viewport images per second to capture; 0 for state only. */
    image_fps: number
    /** Stop on its own after this many episodes; 0 for until told. */
    max_episodes?: number
  })
  | (Correlated & { type: 'record_finish' })
  | (Correlated & { type: 'record_discard' })
  | (Correlated & { type: 'record_stop' })
  | (Correlated & {
    type: 'tool_call'
    call_id: string
    session_id: string
    name: string
    arguments: Record<string, unknown>
    timeout_s: number
  })
  | (Correlated & { type: 'ping'; nonce: number })

/** ─── outbound: Sim Host → both ───────────────────────────────────────────────────────── */

export type FromHost =
  | { type: 'ready'; engine: { name: 'mjswan'; version: string } }
  /** The backend link came up or went down; without it nothing is recorded anywhere. */
  | { type: 'backend'; connected: boolean }
  /** A person pressed a bound key in the viewport (the page hides its "click, then use the arrow keys" hint). */
  | { type: 'input' }
  /** The panel over the viewport opened or closed, by whichever hand: the page makes room for it. */
  | { type: 'internals'; open: boolean }
  | ({ type: 'loaded' } & LoadedInfo)
  | {
    type: 'error'
    code: string
    reason: string
    fix?: string
    request_id?: string
  }
  | ({ type: 'state' } & SimState)
  | ({ type: 'episode_end' } & EpisodeEnd)
  | { type: 'thumbnail'; data_url: string; request_id?: string }
  | ({ type: 'eval_episode'; evaluation_id: string } & EpisodeResult)
  | {
    type: 'eval_done'
    evaluation_id: string
    episodes: EpisodeResult[]
    cancelled: boolean
    error: string | null
  }
  | {
    type: 'record_progress'
    dataset_id: string
    episode_index: number
    frames: number
    seconds: number
  }
  | ({ type: 'record_episode' } & RecordedEpisode)
  | { type: 'record_done'; dataset_id: string; episodes: number; discarded: number }
  | {
    type: 'tool_result'
    call_id: string
    session_id: string
    /** Whether the tool ran and returned without error (not whether the task succeeded). */
    call_ok: boolean
    error: string | null
    source: 'sim'
    state: Record<string, unknown>
    feedback: Record<string, unknown>
    remaining_steps: number | null
    elapsed_ms: number
  }
  | { type: 'pong'; nonce: number }

/** What the Sim Host accepts over the WebSocket: everything, plus the backend's own replies. */
export type WsToHost = ToHost | (Correlated & { type: 'registered'; endpoint_id: string })

export interface RegisterMessage {
  type: 'register'
  scene_key: string
  build_id: string
  tools: string[]
  features: SimFeature[]
  controls: { command: string; label: string }[]
}
