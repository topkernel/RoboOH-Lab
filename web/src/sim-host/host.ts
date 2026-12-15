/**
 * The Sim Host: the one simulation engine of its page, and the message protocol around it.
 *
 * It is loaded on its own (`sim-host.html`) and usually sits in an iframe. Everything a
 * bench does to a robot passes through here — a person's keys, a chosen policy, an
 * evaluation, a recording, a dialogue agent's tool call — and everything the benches show
 * about the robot comes back out as messages (see shared/protocol.ts).
 *
 * Three rules shape the rest:
 *
 *  - The viewport keeps running without the backend. The backend keeps records; it does not
 *    simulate.
 *  - "Let go" and "pause" are different things. Releasing a key sends the command's default
 *    and physics goes on; only `pause` freezes the simulation.
 *  - An episode starts from where its reset put things. What the keys had moved an arm to is
 *    forgotten at a reset, as the engine forgets every command; a demonstration starts over.
 *  - Keys count only while the viewport has focus. Losing focus (or the tab being hidden)
 *    releases every key.
 *  - A key held on a slider that waits for a switch turns the switch on while it is held. A
 *    trained policy's velocity command works that way: off the switch it samples its own
 *    commands, on it follows the sliders.
 */

import type {
  CommandInfo,
  LoadedInfo,
  FromHost,
  OwnPolicy,
  PolicyFile,
  SimFeature,
  SimState,
  TapFrame,
  ToHost,
  WsToHost,
} from '../shared/protocol'
import type { ControlBinding, PolicyRole, SceneMeta, TaskDemo } from '../shared/scene'
import { armPlugins } from './arms'
import { fetchJson, loadEngine, loadManifestReader } from './engine'
import { InternalsPanel, type InternalsView, type LoopView, type SceneFile } from './internals'
import { ikPlugin, ikTerms, type IkCommand } from './ik'
import { describe, onnxSignature, unfit, type OnnxSignature } from './onnxMeta'
import type {
  Bytes,
  ByteSource,
  Catalog,
  EnginePlugins,
  MjswanEngine,
  MjswanEngineState,
  PolicyInput,
  TermActivity,
} from './mjswanTypes'
import { StatusOverlay } from './overlay'
import { plugins, random, tap, tracker } from './plugins'
import { ScriptRunner, scripts, type ScriptArm } from './scripts'
import { readMjz } from './mjz'
import { AgentTools, type ToolContext } from './tools'
import type { Sender, Transport } from './transport'

/** How often the page and the backend are told about the simulation. */
export const STATE_INTERVAL_MS = 100

export class SimHostError extends Error {
  constructor(
    readonly code: string,
    reason: string,
    readonly fix?: string,
  ) {
    super(reason)
    this.name = 'SimHostError'
  }
}

interface Loaded {
  baseUrl: string
  projectId: string
  sceneId: string
  info: LoadedInfo
}

type LoadRequest = Extract<ToHost, { type: 'load' }>

interface Reply {
  (response: FromHost): void
}

/** Reads a document-relative path under `base`, an absolute URL ending in a slash. */
const byteSource =
  (base: string): ByteSource =>
  (relPath) =>
  async () => {
    // Revalidated with the server, as the manifest is: a bundle rebuilt in place must not
    // be served from the browser's cache with its old scene or policies.
    const response = await fetch(new URL(relPath, base), { cache: 'no-cache' })
    if (!response.ok) throw new Error(`场景文件读取失败：${relPath}（HTTP ${response.status}）`)
    return response.arrayBuffer()
  }

/** What the key pressed most recently among those held does. */
const lastHeld = (keys: Map<string, ControlBinding>): ControlBinding | undefined => [...keys.values()].at(-1)

const clamp = (value: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, value))

/** The RoboSim terms a scene's manifest may name: those every scene has, and the arm scenes' own. */
const allPlugins: EnginePlugins = {
  observations: { ...plugins.observations, ...armPlugins.observations },
  terminations: { ...plugins.terminations, ...armPlugins.terminations },
  events: { ...plugins.events, ...armPlugins.events },
  commands: { ...ikPlugin.commands },
}

const isTaskDemo = (demo: SceneMeta['demo'] | undefined): demo is TaskDemo => !!demo && 'script' in demo

export function reasonOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** The strings under `value`, where it is a list of them. */
function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : []
}

/** Whether anything under `value` is a term entry named `name`. */
function mentionsTerm(value: unknown, name: string): boolean {
  if (Array.isArray(value)) return value.some((item) => mentionsTerm(item, name))
  if (!value || typeof value !== 'object') return false
  const record = value as Record<string, unknown>
  return record.name === name || Object.values(record).some((nested) => mentionsTerm(nested, name))
}

/** The observation group the step is recorded through, beside a policy that has no term of
 * ours in what it sees. */
const SIDE_GROUP = 'robosim'

/**
 * A bundle that mjswan's Builder traced states the whole of its policy's input, so nothing can
 * be added to it. The engine computes every observation group each step whether or not the
 * policy reads it, so the step is recorded through a group of our own beside the policy's: the
 * joints the policy acts with, and its command where it has exactly one.
 *
 * Such a bundle names no `policy_joint_names` — the engine takes them from the ONNX's own
 * metadata — so the joints are read off the action terms, which list them as mjlab does.
 */
function withSideTap(policy: PolicyInput | null): PolicyInput | null {
  const observations = policy?.config.observations
  if (!policy || !observations || !('actor' in observations)) return policy
  if (mentionsTerm(observations, 'RoboSim_joint_state')) return policy
  const commands = Object.keys(policy.config.commands ?? {})
  const term: Record<string, unknown> = { name: 'RoboSim_joint_state' }
  if (commands.length === 1) term.command = commands[0]
  const driven = Object.values(policy.config.actions ?? {}).flatMap((action) => {
    const names = (action as { actuator_names?: unknown } | null)?.actuator_names
    return Array.isArray(names) ? names.filter((name): name is string => typeof name === 'string') : []
  })
  if (driven.length > 0) term.joints = driven
  return {
    ...policy,
    config: { ...policy.config, observations: { ...observations, [SIDE_GROUP]: [term] } },
  }
}

/** The joints the policy acts with, as a table can name them: without the entity mjlab prefixes. */
const drivenJoints = (policy: PolicyInput | null): string[] =>
  observedJoints(policy).map((joint) => joint.slice(joint.lastIndexOf('/') + 1))

const sideTerm = (policy: PolicyInput | null): Record<string, unknown> | undefined =>
  (policy?.config.observations?.[SIDE_GROUP] as unknown[] | undefined)?.[0] as
    | Record<string, unknown>
    | undefined

/** What mjlab's velocity command calls its axes, in words; anything else goes by its own label. */
const COMMAND_INPUT_NAMES: Record<string, string> = {
  lin_vel_x: '前进速度',
  lin_vel_y: '平移速度',
  ang_vel_z: '转向角速度',
}

/**
 * What the side group observes, named for the tables: a position and a velocity per joint, then
 * the command's inputs. A bundle built from a task describes its policy's input as a whole, so
 * there is nothing in it to name what each step is shown by.
 */
function sideObsOrder(policy: PolicyInput): string[] {
  const names = drivenJoints(policy).flatMap((joint) => [`${joint} 位置`, `${joint} 速度`])
  const group = sideTerm(policy)?.command
  const entry = typeof group === 'string' ? (policy.config.commands?.[group] ?? null) : null
  const inputs = (entry as { ui?: { inputs?: unknown } } | null)?.ui?.inputs
  for (const input of Array.isArray(inputs) ? inputs : []) {
    const { name, label, type } = (input ?? {}) as { name?: string; label?: string; type?: string }
    if ((type === 'slider' || type === 'checkbox') && name) {
      names.push(COMMAND_INPUT_NAMES[name] ?? label ?? name)
    }
  }
  return names
}

/** The joints the policy acts with: the engine's `policy_joint_names`. */
function policyNames(policy: PolicyInput | null): string[] {
  return policy?.config.policy_joint_names ?? []
}

/** The joints the policy is shown, i.e. those the benches can plot: the RoboSim observation's
 *  own list where there is one, else the joints it acts with. */
function observedJoints(policy: PolicyInput | null): string[] {
  const sections = Object.values(policy?.config.observations ?? {})
  for (const section of sections) {
    const entries = Array.isArray(section) ? section : ((section as { components?: unknown[] })?.components ?? [])
    for (const entry of entries) {
      const term = entry as { name?: unknown; joints?: unknown } | null
      if (term?.name === 'RoboSim_joint_state' && Array.isArray(term.joints)) {
        const joints = term.joints.filter((joint): joint is string => typeof joint === 'string')
        if (joints.length > 0) return joints
      }
    }
  }
  return policyNames(policy)
}

export class SimHost {
  private engine: MjswanEngine | null = null
  private loaded: Loaded | null = null
  private meta: SceneMeta | null = null
  private controlDt = 0
  /** "event" when the MDP has the RoboSim reset term, else the engine's episode counter. */
  private resetReporting: 'event' | 'engine' = 'engine'
  private lastLoad: LoadRequest | null = null

  // commands, by id "<group>:<input>"
  private commandDefaults = new Map<string, number>()
  private commandLimits = new Map<string, [number, number]>()
  /** What the policy's action is, dimension by dimension, as the tables name it. */
  private actionNames: string[] = []
  /** The sliders that wait for a switch, by switch: `{"drive:enabled": ["drive:x", "drive:y"]}`. */
  private gated = new Map<string, string[]>()
  /** Values set through messages, by the demo script or by an agent. */
  private base = new Map<string, number>()
  /** Keys held right now: command → key code → what the key does. */
  private held = new Map<string, Map<string, ControlBinding>>()
  /** The inputs a key moves on or steps through; a new episode finds them back at their defaults. */
  private readonly keyed = new Set<string>()
  private pulse: { command: string; value: number; until: number } | null = null
  private pushSign: 1 | -1 = -1
  /** A demonstration that steps one command input through values. */
  private demo: { nextAt: number; index: number } | null = null
  /** A demonstration the Sim Host performs itself, when the scene has one and it is switched on. */
  private script: ScriptRunner | null = null
  private lastFrameAt = 0
  /** An agent's tools, for the scene in the viewport. Created once; it reads the scene as it changes. */
  private readonly tools: AgentTools
  /** The bodies the scene's policy is shown the position of; an agent is told of them too. */
  private observedBodies: string[] = []
  /** The episode's time limit where the scene has one; how the last episode ended. */
  private episodeLengthS: number | null = null
  private lastEnd: { episode: number; term: string; steps: number } | null = null

  // telemetry
  private frames = 0
  private fpsAt = 0
  private fps = 0
  private realTimeAt = 0
  private realTimeTick = 0
  private realTimeFactor = 0
  private lastStateAt = 0
  /** True while a load is under way: the engine's counters move then, and mean nothing yet. */
  private loading = false
  /** The engine's error already said over the viewport; it stays set until another scene loads. */
  private engineError: string | null = null
  private lastMdpEpisode = -1
  private lastEpisodeTime = 0
  /** The engine's activity log as last read; it only grows at the back. */
  private activitySeen: string[] = []
  private readonly reportedEnds = new Set<number>()

  /** Whatever else must run once per rendered frame: evaluations, recordings, tool calls. */
  readonly frameHooks = new Set<(now: number) => void>()
  private queue: Promise<unknown> = Promise.resolve()
  private readonly status: StatusOverlay
  /** "看内部": the panel over the viewport. It reads the scene as it stands, never a copy of it. */
  private readonly internals: InternalsPanel
  /** The scene's model as it was handed to the engine, to be read again for the panel. */
  private model: Bytes | null = null
  private sceneFiles: Promise<SceneFile[]> | null = null

  constructor(
    private readonly viewport: HTMLElement,
    private readonly transport: Transport,
    private readonly engineVersion: string,
    options: { internalsButton?: boolean } = {},
  ) {
    this.status = new StatusOverlay(viewport)
    this.status.setRetry(() => {
      if (this.lastLoad) this.handle(this.lastLoad, 'app')
    })
    this.tools = new AgentTools(this.toolContext())
    this.internals = new InternalsPanel(
      viewport,
      () => this.internalsView(),
      () => this.readSceneFiles(),
      (open) => this.transport.emitToPage({ type: 'internals', open }),
    )
    if (options.internalsButton === false) this.internals.hideButton()
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    window.addEventListener('blur', this.releaseAll)
    document.addEventListener('visibilitychange', this.onVisibility)
    requestAnimationFrame(this.loop)
  }

  /** "看内部" opened or closed from outside, as the address parameters may ask. */
  showInternals(open: boolean): void {
    if (open) this.internals.show()
    else this.internals.hide()
  }

  /** What the internals panel shows, read as the scene stands now. */
  private internalsView(): InternalsView {
    const engine = this.engine
    const state = engine?.getState()
    const frame = this.episodeFrame()
    const info = this.loaded?.info
    const contract = info?.contract ?? {}
    const labels = new Map((info?.terminations ?? []).map((term) => [term.name, term.label]))
    const frozenBy = state?.mdp.frozenBy?.term
    const loop: LoopView = {
      running: state?.phase === 'running',
      heldBy: frozenBy ? (labels.get(frozenBy) ?? this.meta?.terminations[frozenBy] ?? frozenBy) : null,
      episode: tracker.current?.episode ?? state?.mdp.episode ?? 0,
      step: this.episodeSteps(),
      time: engine ? this.episodeTime() : 0,
      controlDt: this.controlDt,
      fps: this.fps,
      realTimeFactor: this.realTimeFactor,
      policy: info?.policy_role === 'policy' ? (info.policy_name ?? info.policy_id) : null,
      // The whole observation: the joint-state term's part, then what the terms after it gave.
      obs: { names: stringList(contract.obs_order), values: frame ? [...frame.obs, ...tap.rest] : [] },
      action: { names: this.actionNames, values: frame?.action ?? [] },
      commands: engine && state ? this.commandInfos(state) : [],
      terminations: (state?.mdp.terminations ?? []).map((term) => ({
        name: term.name,
        label: labels.get(term.name) ?? this.meta?.terminations[term.name] ?? term.name,
        active: term.active,
        timeOut: term.timeOut,
      })),
    }
    const meta = this.meta
    return {
      scene:
        meta && info
          ? {
              key: info.scene_key,
              id: meta.id,
              name: meta.name,
              description: meta.description,
              robot: meta.robot,
              policy: {
                id: info.policy_id,
                name: info.policy_name,
                role: info.policy_role,
                action: typeof contract.action === 'string' ? contract.action : '',
              },
              simplifications: meta.simplifications,
              reset: meta.reset,
            }
          : null,
      loop,
      arms: Object.entries(meta?.rua?.arms ?? {}).flatMap(([name, spec]) =>
        spec.kind === 'ik'
          ? [{ name, arm: this.armTerm(spec.command).snapshot(), gripper: spec.gripper ?? null }]
          : [],
      ),
    }
  }

  /** The scene's own files: the definition it was generated from, and the model in its archive. */
  private readSceneFiles(): Promise<SceneFile[]> {
    if (!this.sceneFiles) {
      const model = this.model
      this.sceneFiles = (async () => {
        if (!model) return []
        const bytes = typeof model === 'function' ? await model() : model
        const files: SceneFile[] = [
          { name: '场景的定义（RoboSim.json 里这个场景的部分）', text: JSON.stringify(this.meta, null, 2) },
        ]
        for (const [name, text] of Object.entries(await readMjz(bytes))) files.push({ name, text })
        return files
      })()
    }
    return this.sceneFiles
  }

  /** What an agent's tools see of the scene in the viewport, read as it is used. */
  private toolContext(): ToolContext {
    const host = this
    return {
      get rua() {
        return host.meta?.rua ?? null
      },
      arm: (command) => this.armTerm(command),
      limits: (id) => this.commandLimits.get(id) ?? [-Infinity, Infinity],
      current: (id) => this.base.get(id) ?? this.commandDefaults.get(id) ?? 0,
      setCommand: (id, value) => this.setCommand(id, value),
      nextFrame: () =>
        new Promise<void>((resolve) => {
          const once = () => {
            this.frameHooks.delete(once)
            resolve()
          }
          this.frameHooks.add(once)
        }),
      episode: () => {
        const mdp = this.needEngine().getState().mdp
        return {
          // Numbered as the page numbers episodes — the tracker's count, which leaves out the
          // resets a load makes — with the engine's own count beside it: that one moves the
          // moment a reset lands, a frame before the tracker is told.
          number: tracker.current?.episode ?? mdp.episode,
          serial: mdp.episode,
          steps: this.episodeSteps(),
          controlDt: this.controlDt,
          lengthS: this.episodeLengthS,
          endedBy: mdp.frozenBy?.term ?? null,
          running: this.engine?.getState().phase === 'running',
          previous: this.lastEnd,
        }
      },
      objects: () => {
        // Every arm term reads the same model, so the first one there is will do.
        const first = Object.values(this.meta?.rua?.arms ?? {}).find((spec) => spec.kind === 'ik')
        if (!first) return {}
        const arm = this.armTerm(first.command)
        return Object.fromEntries(
          this.observedBodies.flatMap((body) => {
            const world = arm.body(body)
            return world ? [[body, world] as const] : []
          }),
        )
      },
      pause: () => this.needEngine().pause(),
      capture: async () => blobToDataUrl(await this.needEngine().captureThumbnail({ maxDim: 640, quality: 0.8 })),
    }
  }

  /** What the loaded scene lets a person or an agent do; null before the first load. */
  get info(): LoadedInfo | null {
    return this.loaded?.info ?? null
  }

  get sceneMeta(): SceneMeta | null {
    return this.meta
  }

  // ── messages ───────────────────────────────────────────────────────────────────────────

  /** One model operation at a time: a load asked for later waits for the one before it. */
  handle(message: WsToHost, from: Sender): void {
    const respond: Reply = (response) => {
      const withId = { ...response, request_id: message.request_id }
      if (from === 'backend') this.transport.emit(withId)
      else this.transport.emitToPage(withId)
    }
    // A tool call may run for seconds, and one runs at a time, on a queue of its own: a ping, a
    // pause or a load is not kept waiting behind an arm's journey.
    if (message.type === 'tool_call') {
      this.tools
        .submit(message)
        .then((outcome) =>
          respond({
            type: 'tool_result',
            call_id: message.call_id,
            session_id: message.session_id,
            source: 'sim',
            ...outcome,
          }),
        )
        .catch((error: unknown) => this.report(error, respond))
      return
    }
    const task = this.queue.then(() => this.dispatch(message, respond))
    this.queue = task.catch(() => undefined)
    task.catch((error: unknown) => this.report(error, respond))
  }

  private report(error: unknown, respond: Reply): void {
    if (error instanceof SimHostError) {
      respond({ type: 'error', code: error.code, reason: error.message, fix: error.fix })
      return
    }
    console.error('[sim-host]', error)
    respond({ type: 'error', code: 'internal', reason: `仿真端出了错：${reasonOf(error)}` })
  }

  private async dispatch(message: WsToHost, respond: Reply): Promise<void> {
    switch (message.type) {
      case 'registered':
        return // the backend's acknowledgement of our register
      case 'hello':
        return respond(this.ready())
      case 'ping':
        return respond({ type: 'pong', nonce: message.nonce })
      case 'load':
        return this.load(message)
      case 'internals':
        return this.showInternals(message.open)
      case 'thumbnail': {
        this.needScene()
        const blob = await this.needEngine().captureThumbnail({ maxDim: 480, quality: 0.8 })
        return respond({ type: 'thumbnail', data_url: await blobToDataUrl(blob) })
      }
    }
    // Everything below acts on the scene in the viewport.
    this.needScene()
    const engine = this.needEngine()
    switch (message.type) {
      case 'command':
        return this.setCommand(message.command, message.value)
      case 'play':
        return this.play()
      case 'pause':
        return engine.pause()
      case 'reset':
        return this.nextEpisode()
      case 'push':
        return this.push()
      case 'demo':
        return this.setDemo(message.enabled)
      default:
        return respond({
          type: 'error',
          code: 'unsupported_message',
          reason: `仿真端还不认识这种消息：${String((message as ToHost).type)}`,
        })
    }
  }

  private ready(): FromHost {
    return { type: 'ready', engine: { name: 'mjswan', version: this.engineVersion } }
  }

  /** Let the page know whether anything is keeping records behind the viewport. */
  announceBackend(connected: boolean): void {
    this.transport.emitToPage({ type: 'backend', connected })
  }

  /** Says something over the viewport for a while: for a page with no controls of its own to show it. */
  notice(message: string): void {
    this.status.notice(message)
  }

  /** Tell the backend which endpoint this is and what it can do for its scene. */
  register(): boolean {
    if (!this.loaded) return false
    const meta = this.meta
    return this.transport.sendToBackend({
      type: 'register',
      scene_key: this.loaded.info.scene_key,
      build_id: this.loaded.info.build_id,
      tools: [
        ...(this.loaded.info.features.includes('rua_move') ? ['move'] : []),
        'hold',
        'capture_scene',
        'finish',
      ],
      features: this.loaded.info.features,
      controls: (meta?.controls ?? []).map((control) => ({ command: control.command, label: control.label })),
    })
  }

  // ── loading ────────────────────────────────────────────────────────────────────────────

  private async load(message: LoadRequest): Promise<void> {
    this.lastLoad = message
    this.loading = true
    try {
      await this.loadScene(message)
    } catch (error) {
      // "Retry" asks for the scene with its own policy: a file that would not go on is not
      // sent again.
      if (message.policy_file && this.lastLoad === message) this.lastLoad = { ...message, policy_file: undefined }
      throw error
    } finally {
      this.loading = false
    }
  }

  private async loadScene(message: LoadRequest): Promise<void> {
    // Whatever an agent had asked of the old scene is not carried into the new one.
    this.tools.abort()
    // The site's own copy of the bundle — `sim/<build_id>/` under whatever path the app itself is
    // at — unless the message says it is served from somewhere else.
    const baseUrl = `${(message.base_path ?? `${import.meta.env.BASE_URL}sim/${message.build_id}/`).replace(/\/+$/, '')}/`
    // Seeded before the load, because the first episode starts inside it.
    random.seed(message.seed ?? Number.NaN)

    const [document, build] = await Promise.all([
      fetchJson(`${baseUrl}manifest.json`, '场景包的 manifest.json'),
      fetchJson(`${baseUrl}RoboSim.json`, '场景包的 RoboSim.json').catch(() => null),
    ])
    const catalog: Catalog = (await loadManifestReader()).parseManifest(
      document as object,
      byteSource(new URL(baseUrl, window.location.href).href),
    )
    const project = message.project_id ? this.pick(catalog.projects, message.project_id, '工程') : catalog.projects[0]
    if (!project) throw new SimHostError('empty_build', '这个场景包里没有工程')
    const sceneEntry = message.scene_id ? this.pick(project.scenes, message.scene_id, '场景') : project.scenes[0]
    if (!sceneEntry) throw new SimHostError('empty_project', `工程「${project.name}」里没有场景`)
    const sceneMeta = sceneDescription(build, project.id, sceneEntry.id)
    // Asked for by id; not asked for at all, the scene's own choice; null, none.
    const asked = message.policy_id === undefined ? (sceneMeta?.default_policy ?? null) : message.policy_id
    const policyEntry = asked ? this.pick(sceneEntry.policies, asked, '策略') : null
    const described = policyEntry ? sceneMeta?.policies.find((policy) => policy.id === policyEntry.id) : undefined
    const role: PolicyRole | null = policyEntry ? (described?.role ?? 'policy') : null
    // What the page calls them, where it says; the bundle's own names otherwise.
    const sceneName = sceneMeta?.name ?? sceneEntry.name
    const policyName = described?.name ?? policyEntry?.name ?? null

    // `buildScene()` resolves the default policy's bytes; the asked-for one is attached here.
    const sceneInput = await sceneEntry.buildScene()
    sceneInput.plugins = { ...sceneInput.plugins, ...allPlugins }
    // What the scene came with for the policy slot.
    const bundled: PolicyInput | null = policyEntry
      ? withSideTap(
          await (async () => {
            const built = await policyEntry.build()
            return { ...built, plugins: { ...built.plugins, ...allPlugins } }
          })(),
        )
      : null
    // A person's own model takes that slot with everything but its bytes kept.
    const contract: Record<string, unknown> = { ...(described?.contract ?? {}) }
    let own = message.policy_file
      ? this.ownPolicy(message.policy_file, bundled, contract, sceneName, policyName)
      : null
    let policyInput: PolicyInput | null = own?.input ?? bundled
    sceneInput.policy = policyInput
    // The panel shows the files of the scene that is being loaded, not of the one before.
    this.model = sceneInput.model
    this.sceneFiles = null
    this.internals.sceneChanged()
    // A termination with a time limit gives the episode its budget; the shortest such wins.
    const limits = Object.values(policyInput?.config.terminations ?? {})
      .map((term) => Number((term as { episode_length_s?: unknown }).episode_length_s))
      .filter((seconds) => seconds > 0)
    this.episodeLengthS = limits.length > 0 ? Math.min(...limits) : null
    this.lastEnd = null
    // The bodies whose position the policy observes, through the RoboSim observation term.
    this.observedBodies = Object.values(policyInput?.config.observations ?? {}).flatMap((section) => {
      const entries = Array.isArray(section) ? section : ((section as { components?: unknown[] })?.components ?? [])
      return entries.flatMap((entry) => {
        const term = entry as { name?: unknown; bodies?: unknown }
        return term?.name === 'RoboSim_body_state' && Array.isArray(term.bodies)
          ? term.bodies.filter((body): body is string => typeof body === 'string')
          : []
      })
    })

    const engine = await this.ensureEngine()
    // A new episode begins inside the load, and the tracker counts from where it starts, so
    // it is cleared here and not after: wiping it afterwards would lose that first episode.
    this.controlDt = sceneInput.controlDt ?? 0
    tracker.controlDt = this.controlDt
    tracker.current = null
    tracker.lastClosed = null
    this.reportedEnds.clear()
    const sameScene =
      this.loaded !== null &&
      this.loaded.baseUrl === baseUrl &&
      this.loaded.projectId === project.id &&
      this.loaded.sceneId === sceneEntry.id
    // Held at an episode's end when its policy is changed, the scene goes on with the new
    // policy's first episode, as a scene newly loaded does; paused by hand, it stays paused.
    const resume = sameScene && engine.getState().mdp.frozenBy != null
    this.status.show(`正在加载「${sceneName}」…`)
    // Set when the slot took a person's own model and the engine could not run it: the scene
    // goes on with its own policy, and the page hears of the file once it is up.
    let failure: SimHostError | null = null
    try {
      if (sameScene) await engine.setPolicy(policyInput)
      else await engine.loadScene(sceneInput)
    } catch (error) {
      if (!own) throw this.loadFailed(sceneName, error)
      // What the file declares of itself fit; its graph did not. The engine keeps nothing of a
      // policy that fails, so the scene's own goes back in rather than none.
      failure = new SimHostError(
        'own_policy_failed',
        `「${own.shown.name}」放上了「${sceneName}」的策略位，引擎却没能运行它：${reasonOf(error)}`,
        '文件声明的输入输出是对的，问题在计算图里面。场景已经放回自己的策略在跑；换一个导出的文件再试。',
      )
      policyInput = bundled
      sceneInput.policy = policyInput
      this.status.show(`「${own.shown.name}」没能运行，正在放回「${sceneName}」自己的策略…`)
      own = null
      try {
        if (sameScene) await engine.setPolicy(policyInput)
        else await engine.loadScene(sceneInput)
      } catch (again) {
        throw this.loadFailed(sceneName, again)
      }
    }

    this.meta = sceneMeta
    this.resetReporting = mentionsTerm(policyInput?.config.events, 'RoboSim_reset_joints') ? 'event' : 'engine'
    this.readCommands(policyInput, engine.getState())
    this.base.clear()
    this.held.clear()
    this.pulse = null
    this.demo = null
    this.script = null
    this.keyed.clear()
    for (const control of sceneMeta?.controls ?? []) {
      if (control.jog || control.toggle) this.keyed.add(control.command)
    }
    if (!sameScene || resume) engine.play()
    this.hideRays(policyInput)

    const state = engine.getState()
    this.actionNames = this.meta?.record?.action_names ?? []
    // Shown by the side group, where there is one: its joints, its command, and the policy's action.
    if (policyInput && sideTerm(policyInput)) {
      contract.obs_order = sideObsOrder(policyInput)
      this.actionNames = drivenJoints(policyInput)
    }
    const running = own?.shown ?? null
    const info: LoadedInfo = {
      scene_key: `${message.build_id}:${project.id}:${sceneEntry.id}`,
      build_id: message.build_id,
      project_id: project.id,
      scene_id: sceneEntry.id,
      policy_id: policyEntry?.id ?? null,
      policy_name: running ? `本地 · ${running.name}` : policyName,
      policy_role: role,
      policy_file: running,
      features: this.features(policyInput, state),
      contract,
      obs_dim: typeof contract.obs_dim === 'number' ? contract.obs_dim : null,
      act_dim:
        typeof policyInput?.config.policy_num_actions === 'number'
          ? policyInput.config.policy_num_actions
          : policyNames(policyInput).length,
      control_hz: this.controlDt > 0 ? Math.round(1 / this.controlDt) : 0,
      backend: 'wasm',
      joint_names: observedJoints(policyInput),
      commands: this.commandInfos(state),
      terminations: state.mdp.terminations.map((term) => ({
        name: term.name,
        label: sceneMeta?.terminations[term.name] ?? term.name,
      })),
      reset_summary: sceneMeta?.reset?.summary ?? null,
    }
    this.loaded = { baseUrl, projectId: project.id, sceneId: sceneEntry.id, info }
    // Whatever the load did to the engine's counters is not an episode ending: start from here.
    const after = engine.getState().mdp
    this.lastMdpEpisode = after.episode
    // A scene with a reset term of ours reports each episode's start itself, the first one
    // inside the load. One without has to be told, or its first episode counts no steps.
    if (this.resetReporting === 'engine') tracker.noteReset([])
    this.lastEpisodeTime = after.time
    this.activitySeen = after.activity.map(activityKey)
    // Not news any more, if a policy the engine refused left one.
    this.engineError = engine.getState().error?.message ?? null
    this.status.hide()
    this.transport.emit({ type: 'loaded', ...info })
    this.register()
    if (failure) throw failure
  }

  private loadFailed(scene: string, error: unknown): SimHostError {
    this.engineError = this.engine?.getState().error?.message ?? null
    this.status.failed(`「${scene}」没能加载`, reasonOf(error))
    return new SimHostError(
      'load_failed',
      `场景「${scene}」没能加载：${reasonOf(error)}`,
      '打开浏览器控制台看完整报错；确认场景包完整，或换一个场景。',
    )
  }

  /**
   * A person's own ONNX model for the scene's policy slot: the slot's config, plugins and
   * observation terms, with the file's bytes where the scene's model was. Whether the file
   * belongs there is told from what it declares of itself, before the engine sees it — the
   * engine would turn away most of what does not fit only once it runs, and a model with a
   * second input, having nothing to feed it, would run without.
   */
  private ownPolicy(
    file: PolicyFile,
    bundled: PolicyInput | null,
    contract: Record<string, unknown>,
    scene: string,
    replaces: string | null,
  ): { input: PolicyInput; shown: OwnPolicy } {
    if (!bundled) {
      throw new SimHostError(
        'no_policy_slot',
        `「${scene}」这时没有策略在跑，没有位置放「${file.name}」`,
        '先从策略菜单给场景选一个策略，再把你的模型换到它的位置上。',
      )
    }
    const bytes: unknown = file.bytes
    if (!bytes || typeof (bytes as ArrayBuffer).byteLength !== 'number') {
      throw new SimHostError('not_onnx', `「${file.name}」没有带来文件的内容`, '重新选一次这个文件。')
    }
    let signature: OnnxSignature
    try {
      signature = onnxSignature(bytes as ArrayBuffer)
    } catch (error) {
      throw new SimHostError(
        'not_onnx',
        `「${file.name}」读不出模型：${reasonOf(error)}`,
        '这里要的是训练脚本导出的 .onnx 文件。确认没有选错文件，文件也是完整的。',
      )
    }
    const obs = contract.obs_dim
    if (typeof obs !== 'number') {
      throw new SimHostError(
        'policy_mismatch',
        `「${scene}」的策略位没有写明观测有多少维，没法核对「${file.name}」放不放得下`,
        '这是场景包缺了一项：RoboSim.json 里这个策略的 contract 要写上 obs_dim 和 act_dim。',
      )
    }
    const act = typeof bundled.config.policy_num_actions === 'number' ? bundled.config.policy_num_actions : policyNames(bundled).length
    const fit = unfit(signature, { obs, act })
    if (fit.problem) {
      throw new SimHostError(
        'policy_mismatch',
        `「${file.name}」放不进「${scene}」的策略位：${fit.problem}。`,
        `这个位置要的是：一个 float32 的输入，形状 [1, ${obs}]，也就是 ${obs} 维观测；第一个输出 ${act} 个数，也就是动作。这个文件声明的是：${signature.inputs.map(describe).join('；') || '没有输入'} → ${signature.outputs.map(describe).join('；') || '没有输出'}。`,
      )
    }
    return {
      input: { ...bundled, onnx: bytes as ArrayBuffer },
      shown: {
        name: file.name,
        size: (bytes as ArrayBuffer).byteLength,
        replaces,
        signature: { inputs: signature.inputs.map(describe), outputs: signature.outputs.map(describe) },
        open: fit.open,
      },
    }
  }

  /**
   * The rays a sensor casts are the task author's own debugging aid: dozens of magenta lines
   * over the robot. What explains a locomotion policy is its commanded-velocity arrow, which
   * stays.
   */
  private hideRays(policy: PolicyInput | null): void {
    const debug = policy?.config.debug_vis as { sensors?: Record<string, { kind?: unknown }> } | undefined
    for (const [name, sensor] of Object.entries(debug?.sensors ?? {})) {
      // The engine files a drawing under what it draws for: `sensor:`, `reward:` or `command:`.
      if (sensor?.kind === 'raycast') this.engine?.debugVis.set(`sensor:${name}`, false)
    }
  }

  private async ensureEngine(): Promise<MjswanEngine> {
    if (this.engine) return this.engine
    this.status.show('正在启动仿真引擎…')
    try {
      const module = await loadEngine()
      this.engine = await module.createEngine(this.viewport)
    } catch (error) {
      this.status.failed('仿真引擎没能启动', reasonOf(error))
      throw new SimHostError(
        'engine_unavailable',
        `仿真引擎没能启动：${reasonOf(error)}`,
        '需要支持 WebGL 2 的浏览器（较新的 Chrome、Edge 或 Firefox），并且能访问 /vendor/mjswan/ 下的引擎文件。',
      )
    }
    this.engine.subscribe((state) => {
      // Said once. The engine keeps an error until another scene is loaded — a policy it
      // refused, then another that runs, leaves it there — and a load under way reports what
      // went wrong with it in words of its own.
      if (state.error && !this.loading && state.error.message !== this.engineError) {
        this.engineError = state.error.message
        this.status.failed('仿真出错', state.error.message)
      }
    })
    return this.engine
  }

  private needEngine(): MjswanEngine {
    if (!this.engine) throw new SimHostError('no_engine', '仿真引擎还没启动')
    return this.engine
  }

  private needScene(): Loaded {
    if (!this.loaded) throw new SimHostError('no_scene', '还没有加载场景')
    return this.loaded
  }

  private pick<T extends { id: string }>(items: readonly T[], id: string, what: string): T {
    const found = items.find((item) => item.id === id)
    if (!found) {
      const choices = items.map((item) => item.id)
      throw new SimHostError('not_found', `没有这个${what}：${id}`, `可选：${choices.join('、') || '无'}`)
    }
    return found
  }

  // ── commands ──────────────────────────────────────────────────────────────────────────

  /** What the engine exposes as settable, with each input's declared default and bounds. */
  private readCommands(policy: PolicyInput | null, state: MjswanEngineState): void {
    this.commandDefaults.clear()
    this.commandLimits.clear()
    this.gated.clear()
    const commands = policy?.config.commands ?? {}
    for (const descriptor of state.commands) {
      if (descriptor.type !== 'slider' && descriptor.type !== 'checkbox') continue
      const input = commandInput(commands, descriptor.group, descriptor.id.slice(descriptor.group.length + 1))
      this.commandDefaults.set(descriptor.id, input?.default ?? 0)
      this.commandLimits.set(descriptor.id, [descriptor.min ?? -Infinity, descriptor.max ?? Infinity])
      if (descriptor.enabledWhen) {
        const gate = `${descriptor.group}:${descriptor.enabledWhen}`
        this.gated.set(gate, [...(this.gated.get(gate) ?? []), descriptor.id])
      }
    }
  }

  private setCommand(id: string, value: number): void {
    if (!Number.isFinite(value)) throw new SimHostError('bad_value', `指令 ${id} 的值不是数字：${String(value)}`)
    if (!this.commandDefaults.has(id)) {
      const choices = [...this.commandDefaults.keys()]
      throw new SimHostError('unknown_command', `这个场景没有指令项 ${id}`, `可设置：${choices.join('、') || '无'}`)
    }
    const [lo, hi] = this.commandLimits.get(id) ?? [-Infinity, Infinity]
    this.base.set(id, clamp(value, lo, hi))
  }

  /** What a command should be right now: a held key, else a pulse, else what was set last. */
  private resolveCommand(id: string, now: number): number {
    const keys = this.held.get(id)
    const pressed = keys?.size ? lastHeld(keys) : undefined
    // A jog key moves the input on rather than holding it at a value: where it has got to is in `base`.
    if (pressed && !pressed.jog) return pressed.value
    if (this.pulse && this.pulse.command === id && now < this.pulse.until) return this.pulse.value
    return this.base.get(id) ?? this.commandDefaults.get(id) ?? 0
  }

  /** What the jog keys held do over `seconds`: each moves its input on by its rate, within its bounds. */
  private jog(seconds: number): void {
    if (!(seconds > 0)) return
    for (const [id, keys] of this.held) {
      const binding = keys.size ? lastHeld(keys) : undefined
      if (!binding?.jog) continue
      const [lo, hi] = this.commandLimits.get(id) ?? [-Infinity, Infinity]
      const current = this.base.get(id) ?? this.commandDefaults.get(id) ?? 0
      this.base.set(id, clamp(current + binding.jog.rate * seconds, lo, hi))
    }
  }

  /**
   * Bring the engine's commands to what they should be. The engine snaps every command back
   * to its default at an episode reset, so this runs every frame; it writes only on a
   * difference, since each write is an event the engine tells its listeners about.
   */
  private applyCommands(now: number): void {
    const engine = this.needEngine()
    const values = engine.getState().commandValues
    for (const id of this.commandDefaults.keys()) {
      let wanted = this.resolveCommand(id, now)
      // A key held on a slider this switch stands over turns the switch on, for as long as it is held.
      if ((this.gated.get(id) ?? []).some((slider) => this.isHeld(slider))) wanted = 1
      if (values[id] !== wanted) engine.commands.set(id, wanted)
    }
  }

  /** Whether a key is down on a command right now. (Its entry in `held` outlives the last key.) */
  private isHeld(id: string): boolean {
    return (this.held.get(id)?.size ?? 0) > 0
  }

  private push(): void {
    const spec = this.meta?.push
    if (!spec) throw new SimHostError('no_push', '这个场景没有声明扰动方式，所以没有「推一下」')
    this.pushSign = spec.direction === 'alternate' ? ((-this.pushSign) as 1 | -1) : 1
    this.pulse = { command: spec.command, value: spec.value * this.pushSign, until: performance.now() + spec.hold_s * 1000 }
  }

  private setDemo(enabled: boolean): void {
    const spec = this.meta?.demo
    if (enabled && !spec) throw new SimHostError('no_demo', '这个场景没有自带演示脚本')
    if (isTaskDemo(spec)) return this.setTaskDemo(enabled, spec)
    this.demo = enabled && spec ? { nextAt: performance.now() + spec.interval_s * 1000, index: 0 } : null
    if (spec) this.base.delete(spec.command)
  }

  /**
   * A task the Sim Host performs itself, from the beginning of an episode and again after every
   * reset.
   */
  private setTaskDemo(enabled: boolean, spec: TaskDemo): void {
    const script = enabled ? scripts[spec.script] : undefined
    if (enabled && !script) throw new SimHostError('unknown_script', `仿真端没有演示脚本「${spec.script}」`)
    const clock = () => tap.tick * this.controlDt
    this.script = script ? new ScriptRunner(script, this.scriptArms(), clock) : null
    // Whatever the arm was doing, the task is shown from where an episode starts — and shown
    // moving, where the episode before was held on its last frame.
    if (script) this.nextEpisode()
  }

  /** The arms a script may move: those the scene's `rua` drives through `RoboSim_ik`, by name. */
  private scriptArms(): Record<string, ScriptArm> {
    const arms: Record<string, ScriptArm> = {}
    for (const [name, spec] of Object.entries(this.meta?.rua?.arms ?? {})) {
      if (spec.kind !== 'ik' || !spec.gripper) continue
      const { command, gripper } = spec
      arms[name] = {
        aim: ([x, y, z], pitch) => {
          for (const [axis, value] of [['x', x], ['y', y], ['z', z], ['pitch', pitch]] as const) {
            this.setCommand(`${command}:${axis}`, value)
          }
        },
        toBase: (world) => this.armTerm(command).toLocal(world),
        body: (body) => {
          const term = this.armTerm(command)
          const world = term.body(body)
          return world ? term.toLocal(world) : null
        },
        grip: (opening) => this.setCommand(gripper, opening),
      }
    }
    return arms
  }

  /** The scene's `RoboSim_ik` term answering to the command group named, looked up as it is used. */
  private armTerm(command: string): IkCommand {
    const term = ikTerms.get(command)
    if (!term) throw new SimHostError('no_ik', `场景要求逆运动学指令项「${command}」，引擎里却没有它`)
    return term
  }

  private runDemo(now: number): void {
    const spec = this.meta?.demo
    if (!spec || isTaskDemo(spec) || !this.demo || now < this.demo.nextAt) return
    const value = spec.values[this.demo.index % Math.max(spec.values.length, 1)]
    if (value !== undefined) this.base.set(spec.command, value)
    this.demo.index += 1
    this.demo.nextAt = now + spec.interval_s * 1000
  }

  // ── keyboard ──────────────────────────────────────────────────────────────────────────

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.metaKey || event.ctrlKey || event.altKey) return
    // "看内部" is the one key that is the page's and no scene's: it works before a scene is loaded.
    if (event.code === 'KeyI' && !this.meta?.controls.some((control) => control.key === 'KeyI')) {
      if (!event.repeat) this.internals.toggle()
      return
    }
    // A new episode by key: the one way to it where the Sim Host stands on its own page.
    if (event.code === 'KeyR' && !this.meta?.controls.some((control) => control.key === 'KeyR')) {
      event.preventDefault()
      if (this.meta && !event.repeat) this.nextEpisode()
      return
    }
    if (!this.meta) return
    const binding = this.meta.controls.find((control) => control.key === event.code)
    if (!binding) return
    event.preventDefault()
    // The browser repeats a held key's keydown; only the first press is an input.
    if (event.repeat) return
    if (binding.toggle) {
      this.toggle(binding)
    } else {
      let keys = this.held.get(binding.command)
      if (!keys) this.held.set(binding.command, (keys = new Map()))
      if (keys.has(event.code)) return
      keys.set(event.code, binding)
    }
    this.transport.emitToPage({ type: 'input' })
  }

  /** A toggle key: on to whichever of its values the input is not closest to. */
  private toggle(binding: ControlBinding): void {
    const values = binding.toggle?.values ?? []
    if (values.length === 0) return
    const current = this.base.get(binding.command) ?? this.commandDefaults.get(binding.command) ?? 0
    const nearest = values.reduce((best, value) =>
      Math.abs(value - current) < Math.abs(best - current) ? value : best,
    )
    const [lo, hi] = this.commandLimits.get(binding.command) ?? [-Infinity, Infinity]
    const next = values[(values.indexOf(nearest) + 1) % values.length] ?? current
    this.base.set(binding.command, clamp(next, lo, hi))
  }

  private onKeyUp = (event: KeyboardEvent): void => {
    for (const keys of this.held.values()) keys.delete(event.code)
  }

  /** No key outlives the viewport's focus. */
  private releaseAll = (): void => {
    this.held.clear()
  }

  private onVisibility = (): void => {
    if (document.hidden) this.releaseAll()
  }

  // ── the frame loop ────────────────────────────────────────────────────────────────────

  private loop = (now: number): void => {
    requestAnimationFrame(this.loop)
    this.frames += 1
    if (now - this.fpsAt >= 1000) {
      this.fps = (this.frames * 1000) / (now - this.fpsAt)
      this.frames = 0
      this.fpsAt = now
    }
    for (const hook of this.frameHooks) hook(now)
    this.internals.tick(now)
    const elapsed = Math.min(100, now - this.lastFrameAt) / 1000
    this.lastFrameAt = now
    if (!this.engine || this.loading) return
    this.advanceScript()
    this.jog(elapsed)
    this.applyCommands(now)
    this.runDemo(now)
    this.watchEpisodes()
    this.measureRealTime(now)
    if (now - this.lastStateAt >= STATE_INTERVAL_MS) {
      this.lastStateAt = now
      this.emitState()
    }
  }

  /** A script that throws is switched off and said so once: it would otherwise fail at every frame. */
  private advanceScript(): void {
    if (!this.script) return
    try {
      this.script.advance()
    } catch (error) {
      this.script = null
      console.error('[sim-host] the demonstration stopped:', error)
      this.transport.emit({
        type: 'error',
        code: 'script_failed',
        reason: `演示中断了：${reasonOf(error)}`,
        fix: '重新开始演示；若仍中断，打开浏览器控制台看完整报错。',
      })
    }
  }

  private measureRealTime(now: number): void {
    if (this.controlDt <= 0 || now - this.realTimeAt < 1000) return
    const simulated = (tap.tick - this.realTimeTick) * this.controlDt
    this.realTimeFactor = (simulated * 1000) / (now - this.realTimeAt)
    this.realTimeTick = tap.tick
    this.realTimeAt = now
  }

  /**
   * The last step the episode in progress has run. A recorded frame belongs to the episode it
   * was recorded in: right after a reset the last frame on record is still the previous
   * episode's, and reading it as the new one's would show the new episode's number and step
   * count beside the old one's time and joints.
   */
  private episodeFrame(): TapFrame | null {
    const frame = tap.latest
    if (!frame || !tracker.current) return frame
    return frame.tick > tracker.current.tick ? frame : null
  }

  /**
   * Control steps the episode has run. A frame is recorded at the pass after the step it
   * stands for, so while the episode goes on the count is of recorded frames. Held on its
   * last frame there is no next pass: the engine's own clock counts that last step too,
   * whose outcome is the frame on screen.
   */
  private episodeSteps(): number {
    const mdp = this.needEngine().getState().mdp
    return mdp.frozenBy && this.controlDt > 0 ? Math.round(mdp.time / this.controlDt) : tracker.steps()
  }

  /** The episode's clock: its steps times what a step takes, from the same count. */
  private episodeTime(): number {
    return this.episodeSteps() * this.controlDt
  }

  private emitState(): void {
    const state = this.needEngine().getState()
    const frame = this.episodeFrame()
    const payload: SimState = {
      phase: state.phase,
      loading: state.loading,
      policy_id: this.loaded?.info.policy_id ?? null,
      policy_file: this.loaded?.info.policy_file?.name ?? null,
      episode: tracker.current?.episode ?? state.mdp.episode,
      episode_time: this.episodeTime(),
      episode_steps: this.episodeSteps(),
      joint_pos: frame?.jointPos ?? [],
      joint_vel: frame?.jointVel ?? [],
      command: { ...state.commandValues },
      action: frame?.action ?? [],
      fps: Math.round(this.fps),
      real_time_factor: Math.round(this.realTimeFactor * 100) / 100,
      active_terminations: state.mdp.terminations.filter((term) => term.active).map((term) => term.name),
      frozen_by: state.mdp.frozenBy?.term ?? null,
    }
    this.transport.emit({ type: 'state', ...payload })
  }

  // ── episodes ──────────────────────────────────────────────────────────────────────────

  /** Resumes the simulation — or, where an episode is held on its last frame, starts the next. */
  private play(): void {
    const engine = this.needEngine()
    if (engine.getState().mdp.frozenBy) this.nextEpisode()
    else engine.play()
  }

  /**
   * A new episode from where its reset puts things. An episode held on its last frame is left
   * only by this, and plays on: the engine alone would let an ended episode run past its end
   * on `play`, and a reset by itself leaves the simulation stopped.
   */
  private nextEpisode(): void {
    const engine = this.needEngine()
    const held = engine.getState().mdp.frozenBy !== null
    engine.reset()
    if (held) engine.play()
  }

  /**
   * The engine's episode counter moves on every reset. It is the end of an episode only
   * when a termination fired; a person pressing "reset", or a policy switch, is not.
   *
   * A scene's terminations hold the episode on its last frame (the bundles set every one to
   * `on_fire: freeze`), so an episode ends twice as far as this can see: when it is held, and
   * when the reset that follows closes it. It is reported the first time, while what it ended
   * on is still there to be looked at.
   */
  private watchEpisodes(): void {
    const mdp = this.needEngine().getState().mdp
    const current = tracker.current
    if (mdp.frozenBy && current && !this.reportedEnds.has(current.episode)) {
      this.reportedEnds.add(current.episode)
      this.reportEnd(
        current.episode,
        mdp.frozenBy.term,
        this.episodeSteps(),
        this.episodeFrame()?.jointPos ?? [],
      )
    }
    if (mdp.episode === this.lastMdpEpisode) {
      this.lastEpisodeTime = mdp.time
      return
    }
    const closedNumber = this.lastMdpEpisode
    this.lastMdpEpisode = mdp.episode
    const episodeTime = this.lastEpisodeTime
    this.lastEpisodeTime = mdp.time
    // A new episode begins from where the reset put things.
    for (const id of this.keyed) this.base.delete(id)
    this.script?.restart()
    if (closedNumber < 0) {
      this.activitySeen = mdp.activity.map(activityKey)
      return
    }
    if (this.resetReporting === 'engine') tracker.noteReset(tap.latest?.jointPos ?? [])
    const fresh = this.freshActivity(mdp.activity)
    const closed = tracker.lastClosed
    // The engine's log names a termination by its key in the document ("fallen"), which is
    // what the page knows it by; the RoboSim term only knows its own class's name.
    const byLog = [...fresh].reverse().find(isAnEnding)
    const ended = byLog?.name ?? closed?.endedBy?.term ?? null
    if (!closed || !ended || this.reportedEnds.has(closed.episode)) return
    const steps =
      closed.endTick > closed.startTick ? closed.endTick - closed.startTick : Math.round(episodeTime / this.controlDt)
    this.reportEnd(closed.episode, ended, steps, closed.endedBy?.jointPos ?? [])
  }

  /** Tells the page an episode is over, how, and after how long; the tools read the same. */
  private reportEnd(episode: number, ended: string, steps: number, finalJointPos: number[]): void {
    const end: FromHost = {
      type: 'episode_end',
      episode,
      steps,
      duration_s: steps * this.controlDt,
      terminated_by: ended,
      label: this.meta?.terminations[ended] ?? ended,
      survived: false,
      final_joint_pos: finalJointPos,
      policy_id: this.loaded?.info.policy_id ?? null,
      policy_file: this.loaded?.info.policy_file?.name ?? null,
    }
    this.lastEnd = { episode, term: ended, steps }
    this.transport.emit(end)
  }

  /**
   * What the engine's activity log gained since it was last read. The log only grows at the
   * back and drops from the front past 32 entries, so what was read is a block somewhere in
   * it: align on that block rather than on single entries, which repeat between episodes
   * (the same term at the same episode time).
   */
  private freshActivity(activity: ReadonlyArray<TermActivity>): TermActivity[] {
    const current = activity.map(activityKey)
    let seen = 0
    for (let dropped = 0; dropped <= this.activitySeen.length; dropped++) {
      const kept = this.activitySeen.length - dropped
      let same = true
      for (let i = 0; i < kept; i++) {
        if (this.activitySeen[dropped + i] !== current[i]) {
          same = false
          break
        }
      }
      if (same) {
        seen = kept
        break
      }
    }
    this.activitySeen = current
    return activity.slice(seen)
  }

  // ── what the page may offer ───────────────────────────────────────────────────────────

  private features(policy: PolicyInput | null, state: MjswanEngineState): SimFeature[] {
    const meta = this.meta
    const hasState = mentionsTerm(policy?.config.observations, 'RoboSim_joint_state')
    const hasEpisodes = state.mdp.terminations.length > 0
    const list: SimFeature[] = []
    if (meta?.controls.length) list.push('keyboard')
    if (meta?.push) list.push('push')
    if (meta?.policies.some((p) => p.role === 'policy')) list.push('policy')
    if (meta?.policies.some((p) => p.role === 'none')) list.push('policy_off')
    if (hasState) list.push('state')
    if (hasState && hasEpisodes) list.push('episodes')
    if (meta?.demo) list.push('demo')
    if (hasState && meta?.collectible && meta.record) list.push('record')
    if (hasState && hasEpisodes && meta?.evaluable && meta.policies.some((p) => p.role === 'policy')) list.push('eval')
    if (hasState && meta?.rua && Object.keys(meta.rua.arms).length > 0) list.push('rua_move')
    if (hasState) list.push('rua_hold', 'rua_capture_scene')
    list.push('rua_finish')
    return list
  }

  private commandInfos(state: MjswanEngineState): CommandInfo[] {
    return state.commands
      .filter((command) => command.type === 'slider')
      .map((command) => ({
        id: command.id,
        label: command.label,
        min: command.min ?? 0,
        max: command.max ?? 1,
        step: command.step ?? 0.05,
        value: state.commandValues[command.id] ?? 0,
      }))
  }
}

// ── helpers ─────────────────────────────────────────────────────────────────────────────

/** What tells two log entries apart: everything but the order they came in. */
function activityKey(entry: TermActivity): string {
  return `${entry.kind}|${entry.name}|${entry.what}|${entry.time}`
}

/** A termination firing, as the engine logs it when it ends an episode. */
function isAnEnding(entry: TermActivity): boolean {
  return entry.kind === 'termination' && entry.what !== 'frozen' && !entry.off
}

/** A command group's one input, as the manifest declares it (the engine's list has no default). */
function commandInput(
  commands: Record<string, unknown>,
  group: string,
  name: string,
): { default?: number } | undefined {
  const entry = commands[group] as { ui?: { inputs?: unknown } } | undefined
  const inputs = entry?.ui?.inputs
  if (!Array.isArray(inputs)) return undefined
  const input = inputs.find((item) => (item as { name?: unknown } | null)?.name === name)
  return input && typeof input === 'object' ? (input as { default?: number }) : undefined
}

function sceneDescription(build: unknown, projectId: string, sceneId: string): SceneMeta | null {
  const scenes = (build as { scenes?: unknown } | null)?.scenes
  if (!Array.isArray(scenes)) return null
  const scene = scenes.find(
    (item): item is SceneMeta =>
      !!item &&
      typeof item === 'object' &&
      (item as SceneMeta).project_id === projectId &&
      (item as SceneMeta).id === sceneId,
  )
  return scene ?? null
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let text = ''
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return `data:${blob.type || 'image/jpeg'};base64,${btoa(text)}`
}
