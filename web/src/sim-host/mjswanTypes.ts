/**
 * The part of mjswan's engine API that the Sim Host uses, written out as structural types.
 *
 * Why not `import type … from 'mjswan'`: that package's `types` entry points into its `.ts`
 * sources, which import `three`, `mujoco` and `react`; referring to them would pull all of
 * that into this project's type check. The engine itself is loaded at runtime from the
 * vendored copy (see scripts/vendor-mjswan.mjs) and never bundled, so a local copy of the
 * few interfaces involved is both the lighter and the more honest dependency.
 *
 * Field by field these follow mjswan 0.14.0's `src/engine/types.ts` and
 * `src/manifest/index.ts`. When the vendored engine is upgraded, re-read those two files.
 */

export type Bytes = ArrayBuffer | (() => Promise<ArrayBuffer>)

/** Any term class: what a registry holds, whatever its constructor takes. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyTerm = new (...args: never[]) => unknown

/**
 * Custom MDP terms, registered per load and looked up by the name a config entry carries.
 * Observations, terminations and commands are constructed with `(runner, config)`; events
 * with `(config)` alone and handed the model in each call.
 */
export interface EnginePlugins {
  observations?: Record<string, AnyTerm>
  terminations?: Record<string, AnyTerm>
  events?: Record<string, AnyTerm>
  commands?: Record<string, AnyTerm>
}

export interface TerminationConfig {
  name: string
  params?: Record<string, unknown>
  time_out?: boolean
}

export interface EventConfig {
  name: string
  params?: Record<string, unknown>
  mode?: 'startup' | 'reset' | 'interval' | 'manual'
  [key: string]: unknown
}

/** The engine's policy config: a manifest policy entry merged with its MDP's term sets. */
export type PolicyConfig = Record<string, unknown> & {
  policy_joint_names?: string[]
  policy_num_actions?: number
  in_keys?: string[]
  out_keys?: (string | string[])[]
  observations?: Record<string, unknown>
  actions?: Record<string, unknown>
  terminations?: Record<string, TerminationConfig>
  commands?: Record<string, unknown>
  events?: EventConfig[]
}

export interface PolicyInput {
  config: PolicyConfig
  onnx: Bytes
  graphs?: Record<string, Bytes>
  motions?: { name: string; data: Bytes; default?: boolean }[]
  plugins?: EnginePlugins
}

export interface SceneInput {
  model: Bytes
  modelFormat?: 'mjz' | 'mjb'
  policy?: PolicyInput | null
  viewer?: Record<string, unknown>
  controlDt?: number
  plugins?: EnginePlugins
}

export interface CommandDescriptor {
  /** `"<group>:<input>"`. */
  id: string
  group: string
  type: 'slider' | 'checkbox' | 'button'
  label: string
  min?: number
  max?: number
  step?: number
  /** For a slider: the input in its group that has to be on before it counts. */
  enabledWhen?: string
}

export type OnFire = 'reset' | 'freeze' | { delay: number } | { freeze: number }

export interface TerminationTermReport {
  name: string
  timeOut: boolean
  /** Its condition held at the last control step. */
  active: boolean
  /** Episode time its condition last turned true this episode; null once reset. */
  firedAt: number | null
  resetAt: number | null
  enabled: boolean
  onFire: OnFire
}

export interface TermActivity {
  kind: 'termination' | 'event'
  name: string
  what: 'fired' | 'frozen' | 'reset'
  /** Episode time, in seconds. */
  time: number
  off?: boolean
  byHand?: boolean
}

/** Immutable snapshot pushed to subscribers and returned by `getState()`. */
export interface MjswanEngineState {
  phase: 'running' | 'paused'
  loading: boolean
  loadingMessage: string | null
  error: Error | null
  commands: ReadonlyArray<CommandDescriptor>
  commandValues: Readonly<Record<string, number>>
  mdp: {
    /** Resets since the engine started. */
    episode: number
    /** Episode time, in seconds. */
    time: number
    terminations: ReadonlyArray<TerminationTermReport>
    events: ReadonlyArray<{ name: string; mode: 'reset' | 'interval' | 'manual'; firedAt: number | null; armed: boolean }>
    frozenBy: Readonly<{ term: string; at: number; resumesAt: number | null }> | null
    /** The latest activity, oldest first, at most 32 entries. */
    activity: ReadonlyArray<TermActivity>
  }
}

export interface CreateEngineOptions {
  /** Load `mujoco/mt`, which needs cross-origin isolation. Off: single-threaded WASM. */
  multithreaded?: boolean
  termSeed?: number
}

/** A headless, instance-scoped simulation engine. Create with `createEngine`. */
export interface MjswanEngine {
  /** Full model rebuild. */
  loadScene(input: SceneInput): Promise<void>
  /** Live; keeps the model. Null clears the policy. */
  setPolicy(input: PolicyInput | null): Promise<void>
  play(): void
  pause(): void
  reset(): void
  captureThumbnail(options?: { maxDim?: number; quality?: number }): Promise<Blob>
  dispose(): void
  getState(): MjswanEngineState
  subscribe(listener: (state: MjswanEngineState) => void): () => void
  readonly commands: { set(id: string, value: number): void; trigger(id: string): void }
  /** The scene's debug drawings: all of them at once, or one by its id. */
  readonly debugVis: { setEnabled(on: boolean): void; set(id: string, on: boolean): void }
  readonly camera: { frame(): void; set(view: Record<string, unknown>): void }
}

export interface MjswanModule {
  createEngine(element: HTMLElement, options?: CreateEngineOptions): Promise<MjswanEngine>
}

// ── mjswan/manifest ──────────────────────────────────────────────────────────────────────

/** Maps a checked document-relative path (e.g. `robosim/cartpole/scene.mjz`) to bytes. */
export type ByteSource = (relPath: string) => Bytes

export interface ManifestPolicyEntry {
  id: string
  name: string
  default?: boolean
  build(): PolicyInput
}

export interface ManifestSceneEntry {
  id: string
  name: string
  policies: ManifestPolicyEntry[]
  /** An omitted policy is the scene's default one. */
  buildScene(options?: { policy?: string | null }): Promise<SceneInput>
}

export interface Catalog {
  /** The default project first. */
  projects: {
    id: string
    name: string
    default: boolean
    scenes: ManifestSceneEntry[]
  }[]
}

/**
 * Parse a build's `manifest.json` (object or JSON string) into a catalog; throws for a
 * document this reader cannot read, or one that names anything outside itself.
 */
export type ParseManifest = (manifest: object | string, source: ByteSource) => Catalog

export interface ManifestModule {
  parseManifest: ParseManifest
}
