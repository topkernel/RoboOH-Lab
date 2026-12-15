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
 *  - The scene runs on files — its model, the bundle's manifest, the Lab's own description of
 *    it — and those can be changed in the page. A change is kept in the browser, goes into
 *    every load of that bundle from then on, and is refused as a whole if the scene will not
 *    load with it: the scene then runs on the files as they were, and says why.
 */

import type {
  BundleAccount,
  BundleEdits,
  BundleFile,
  CommandInfo,
  FileEdit,
  FileWhere,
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
import { BUNDLE_ID, fileList, fileListText, packBundle, unpackBundle, type BundleFiles } from './bundle'
import { fetchJson, fetchText, loadEngine, loadManifestReader } from './engine'
import { InternalsPanel, type InternalsView, type LoopView, type SavedBundle, type SceneFile, type SceneFiles, type SceneNote } from './internals'
import { ikPlugin, ikTerms, type IkCommand } from './ik'
import { binaryCount, readMjz, rewriteMjz } from './mjz'
import { describe, onnxSignature, unfit, type OnnxSignature } from './onnxMeta'
import type {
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
  /** Built on changed files. A policy swapped in place leaves the model as it was built. */
  rebuilt: boolean
}

/** One bundle's documents as the scene in the viewport was loaded from them. */
interface SceneBundle {
  /** An absolute URL ending in a slash. */
  baseUrl: string
  buildId: string
  /** The scene's own names in the manifest, as asked for or taken as the bundle's first. */
  projectId: string
  sceneId: string
  /** As published. */
  published: { manifest: string; meta: string | null }
  /** As the scene runs on them. */
  edits: BundleEdits
  /** The scene's archive, by its path in the bundle. */
  archive: string | null
  /** The bundle's files, where a person opened it from their own: nothing is fetched for it. */
  local: BundleFiles | null
}

type LoadRequest = Extract<ToHost, { type: 'load' }>

interface Reply {
  (response: FromHost): void
}

/** Reads a file of a bundle under `base`, an absolute URL ending in a slash. */
async function fetchBytes(base: string, relPath: string): Promise<ArrayBuffer> {
  // Revalidated with the server, as the manifest is: a bundle rebuilt in place must not be
  // served from the browser's cache with its old scene or policies.
  const response = await fetch(new URL(relPath, base), { cache: 'no-cache' })
  if (!response.ok) throw new Error(`场景文件读取失败：${relPath}（HTTP ${response.status}）`)
  return response.arrayBuffer()
}

/** Where the browser keeps the description files changed in the page, by bundle. */
const EDITS_KEY = 'robosim.lab.edits'

/** Said with every refusal of changed files: what became of the scene, and the way back. */
const BUNDLE_FIX =
  '场景包是「看内部 → 场景文件」里「另存为场景包」存出来的 zip（或者把一个场景包目录压成的 zip），名字只能用字母、数字、点、横线和下划线，并且不能和站点上已有的重名。'
const EDIT_FIX =
  '场景已经按改动之前的文件重新加载。回到「看内部 → 场景文件」改好再应用，或把文件改回发布时的内容。'
/** Said where what was refused had been kept from an earlier visit: it is not kept any more. */
const EDIT_FORGOTTEN =
  '浏览器里保存的这些修改没能加载，已经去掉了；场景按发布时的文件在运行。要再改，回到「看内部 → 场景文件」。'

/** A text file the panel will not offer to change: larger than any description file here. */
const LARGEST_EDITABLE = 200_000

const hasEdits = (edits: BundleEdits): boolean =>
  edits.manifest !== undefined || edits.meta !== undefined || Object.keys(edits.archives ?? {}).length > 0

/** The description files a browser kept for each bundle; only what reads back as edits. */
function keptEdits(): Map<string, BundleEdits> {
  const kept = new Map<string, BundleEdits>()
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(EDITS_KEY) ?? '{}')
    const byBuild = stored && typeof stored === 'object' ? (stored as Record<string, unknown>) : {}
    for (const [build, value] of Object.entries(byBuild)) {
      const edits = cleanEdits(value)
      if (hasEdits(edits)) kept.set(build, edits)
    }
  } catch {
    // Nothing kept that can be read — or nowhere to keep anything.
  }
  return kept
}

/** Of what came as changes, only the text: a message is taken as it arrives. */
function cleanEdits(value: unknown): BundleEdits {
  const records = (held: unknown): Record<string, unknown> =>
    held && typeof held === 'object' ? (held as Record<string, unknown>) : {}
  const texts = (held: unknown): Record<string, string> =>
    Object.fromEntries(Object.entries(records(held)).filter((pair): pair is [string, string] => typeof pair[1] === 'string'))
  const record = records(value)
  const edits: BundleEdits = {}
  if (typeof record.manifest === 'string') edits.manifest = record.manifest
  if (typeof record.meta === 'string') edits.meta = record.meta
  const archives: Record<string, Record<string, string>> = {}
  for (const [archive, entries] of Object.entries(records(record.archives))) {
    const files = texts(entries)
    if (Object.keys(files).length > 0) archives[archive] = files
  }
  if (Object.keys(archives).length > 0) edits.archives = archives
  return edits
}

/** The edits a set of changes makes of the ones before: a file's text replaced, or put back. */
function mergeEdits(before: BundleEdits, changes: readonly FileEdit[]): BundleEdits {
  const edits: BundleEdits = { ...before }
  const put = (file: 'manifest' | 'meta', text: string | null): void => {
    if (text === null) delete edits[file]
    else edits[file] = text
  }
  // The archive maps are copied before a file is set in one: `before` stays as it was.
  const archives: Record<string, Record<string, string>> = Object.fromEntries(
    Object.entries(before.archives ?? {}).map(([archive, entries]) => [archive, { ...entries }]),
  )
  for (const { where, text } of changes) {
    if (where.kind === 'manifest' || where.kind === 'meta') put(where.kind, text)
    else {
      const entries = archives[where.archive] ?? {}
      if (text === null) delete entries[where.entry]
      else entries[where.entry] = text
      if (Object.keys(entries).length > 0) archives[where.archive] = entries
      else delete archives[where.archive]
    }
  }
  if (Object.keys(archives).length > 0) edits.archives = archives
  else delete edits.archives
  return edits
}

/** A changed JSON document. One that is not JSON is refused here, before anything is loaded. */
function editedJson(text: string, name: string): unknown {
  try {
    return JSON.parse(text)
  } catch (error) {
    throw new SimHostError(
      'bad_edit',
      `改过的 ${name} 读不出来：${reasonOf(error)}`,
      '多半是多了或少了逗号、引号或括号没配上。' + EDIT_FIX,
    )
  }
}

/** A bundle's account of itself as a page shows a scene by it: its name and its scenes that are objects with a name; none where there is none. */
function bundleAccount(build: unknown): BundleAccount | null {
  const record = build as { name?: unknown; description?: unknown; scenes?: unknown } | null
  const scenes = (Array.isArray(record?.scenes) ? record.scenes : []).filter(
    (item): item is SceneMeta => !!item && typeof item === 'object' && typeof (item as SceneMeta).id === 'string',
  )
  if (typeof record?.name !== 'string' || scenes.length === 0) return null
  return { name: record.name, description: typeof record.description === 'string' ? record.description : '', scenes }
}

/** The Lab's description of a bundle as published: none where there is none, or none that is JSON. */
function publishedMeta(text: string | null): unknown {
  try {
    return text === null ? null : JSON.parse(text)
  } catch {
    return null
  }
}

/** The scene's archive, by its path in the bundle, as the manifest names it. */
function archiveOf(document: unknown, projectId: string, sceneId: string): string | null {
  const projects = (document as { projects?: unknown } | null)?.projects
  if (!Array.isArray(projects)) return null
  const project = projects.find((item) => (item as { id?: unknown } | null)?.id === projectId) as
    | { scenes?: unknown }
    | undefined
  const scene = (project?.scenes as unknown[] | undefined)?.find(
    (item) => (item as { id?: unknown } | null)?.id === sceneId,
  ) as { scene?: unknown } | undefined
  return typeof scene?.scene === 'string' ? `${projectId}/${sceneId}/${scene.scene}` : null
}

/** The files a person changed, as the page names them. */
function editedNames(
  edits: BundleEdits,
  published: { manifest: string; meta: string | null },
  archive: string | null,
  /** The archive's text files as published; read only where files of it were changed. */
  publishedFiles: Record<string, string>,
): string[] {
  const names: string[] = []
  if (edits.manifest !== undefined && edits.manifest !== published.manifest) names.push('manifest.json')
  if (edits.meta !== undefined && edits.meta !== published.meta) names.push('RoboSim.json')
  if (archive === null) return names
  for (const [entry, text] of Object.entries(edits.archives?.[archive] ?? {})) {
    if (text !== publishedFiles[entry]) names.push(entryName(archive, entry))
  }
  return names
}

/** A file of an archive as the page names it. */
function entryName(archive: string, entry: string): string {
  return `${archive.slice(archive.lastIndexOf('/') + 1)} 里的 ${entry}`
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
  /** The request the scene showing was loaded by, as asked: a change to its files is a change to it. */
  private shown: LoadRequest | null = null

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
  /** The bundle the scene in the viewport was loaded from, as published and as changed. */
  private bundle: SceneBundle | null = null
  private sceneFiles: Promise<SceneFiles> | null = null
  /** The description files a person changed, by bundle; kept in the browser across visits. */
  private readonly kept: Map<string, BundleEdits> = keptEdits()
  /** Bundles opened from a person's own files, by the name taken from the file; they live as long as the page. */
  private readonly local = new Map<string, BundleFiles>()
  /** What names the site's own bundles have, once asked; read from `sim/index.json`, where there is one. */
  private siteBundles: Promise<Set<string>> | null = null
  /** How many scenes have been loaded: what the panel draws once per load is drawn again for each. */
  private loads = 0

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
      { apply: (changes) => this.applyEdits(changes), saveBundle: (id) => this.saveBundle(id), openBundle: (file) => this.openBundle(file) },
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
      loads: this.loads,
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
              edits: info.edits,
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

  /**
   * A bundle a person picked, kept under the name its zip gives itself. That name is refused
   * where the site has a bundle of its own by it: the two would be taken for one.
   */
  private async takeBundle(file: BundleFile): Promise<string> {
    try {
      const unpacked = await unpackBundle(file.bytes, file.name)
      const id = unpacked.id
      if ((await this.siteBundleNames()).has(id)) {
        throw new Error(`它的名字「${id}」和这个站点上的一个场景包一样，打开后会和它分不清：另存时换个名字`)
      }
      this.local.set(id, unpacked.files)
      return id
    } catch (error) {
      throw new SimHostError('bad_bundle', `打不开「${file.name}」：${reasonOf(error)}`, BUNDLE_FIX)
    }
  }

  /** The names of the bundles the site hosts; none where it says. */
  private siteBundleNames(): Promise<Set<string>> {
    if (!this.siteBundles) {
      this.siteBundles = fetchJson(`${import.meta.env.BASE_URL}sim/index.json`, '场景包的索引')
        .then((index: unknown) => {
          const builds = (index as { builds?: unknown } | null)?.builds
          return new Set(Array.isArray(builds) ? builds.filter((id): id is string => typeof id === 'string') : [])
        })
        .catch(() => new Set<string>())
    }
    return this.siteBundles
  }

  /** A file of a bundle as published: from the person's own copy where they opened it from one. */
  private fileBytes(bundle: SceneBundle, relPath: string): Promise<ArrayBuffer> {
    const own = bundle.local?.get(relPath)
    return own ? Promise.resolve(own.slice().buffer as ArrayBuffer) : fetchBytes(bundle.baseUrl, relPath)
  }

  /**
   * The bundle as the scene runs on it, packed to be kept or given away under a name of its
   * own. Every file travels: the ones a person changed as they are now — in it they are the
   * published ones — and the rest as published.
   */
  async saveBundle(buildId: string): Promise<SavedBundle> {
    const bundle = this.bundle
    if (!bundle) throw new SimHostError('no_scene', '还没有加载场景，没有场景包可存')
    const id = buildId.trim()
    if (id === bundle.buildId) {
      throw new SimHostError('bad_bundle', `「${id}」是正在用的场景包的名字：另存要换一个，不然放回站点时会把原来那份盖掉`, BUNDLE_FIX)
    }
    if (!BUNDLE_ID.test(id)) {
      throw new SimHostError('bad_bundle', '场景包的名字只能用字母、数字、点、横线和下划线，开头要是字母或数字，至多 64 个字符', BUNDLE_FIX)
    }
    if ((await this.siteBundleNames()).has(id)) {
      throw new SimHostError('bad_bundle', `这个站点上已经有叫「${id}」的场景包：另存要换一个名字，免得和它分不清`, BUNDLE_FIX)
    }
    const encoder = new TextEncoder()
    // Every file of the bundle, by the list it was published with, or by what the person's own copy holds.
    const listed = bundle.local ? [...bundle.local.keys()] : fileList(await fetchText(`${bundle.baseUrl}files.json`, '场景包的文件清单 files.json'))
    const names = [...new Set([...listed.filter((name) => name !== 'files.json'), 'files.json'])].sort()
    const files: [string, Uint8Array][] = []
    for (const name of names) {
      if (name === 'files.json') files.push([name, encoder.encode(fileListText(names))])
      else if (name === 'manifest.json') files.push([name, encoder.encode(bundle.edits.manifest ?? bundle.published.manifest)])
      else if (name === 'RoboSim.json') {
        const meta = bundle.edits.meta ?? bundle.published.meta
        if (meta !== null) files.push([name, encoder.encode(meta)])
      } else if (name === bundle.archive && bundle.edits.archives?.[name] && Object.keys(bundle.edits.archives[name] ?? {}).length > 0) {
        files.push([name, new Uint8Array(await rewriteMjz(await this.fileBytes(bundle, name), bundle.edits.archives[name] ?? {}))])
      } else files.push([name, new Uint8Array(await this.fileBytes(bundle, name))])
    }
    const bytes = await packBundle(id, files)
    return { name: `${id}.zip`, bytes, files: files.length, changed: this.loaded?.info.edits ?? [] }
  }

  /** The scene's own files, as the scene runs on them: as published where nobody changed them. */
  private readSceneFiles(): Promise<SceneFiles> {
    if (!this.sceneFiles) this.sceneFiles = this.sceneFilesOf()
    return this.sceneFiles
  }

  private async sceneFilesOf(): Promise<SceneFiles> {
    const bundle = this.bundle
    if (!bundle) return { build_id: '', files: [], scene: { project_id: '', scene_id: '', terminations: {} } }
    const { edits, published, archive } = bundle
    const files: (SceneFile | SceneNote)[] = []
    if (this.meta) {
      files.push({
        name: 'RoboSim.json 里这个场景的部分',
        what: '整个 RoboSim.json 里属于这个场景的那一段，单独列出来好找。要改，改下面的整个文件。',
        text: JSON.stringify(this.meta, null, 2),
        published: '',
        where: null,
      })
    }
    // A document the bundle does not have, and nobody added, is not listed.
    const document = (where: FileWhere, name: string, what: string, was: string | null, now: string | undefined): void => {
      const text = now ?? was
      if (text !== null) files.push({ name, what, text, published: was, where })
    }
    document(
      { kind: 'manifest' },
      'manifest.json',
      '场景包的清单：每个场景有哪些策略，观测、动作、指令、终止条件各由哪些项组成。引擎读的就是它。',
      published.manifest,
      edits.manifest,
    )
    document(
      { kind: 'meta' },
      'RoboSim.json',
      'RoboSim 对场景的说明：名字、描述、按键绑的是哪条指令、终止条件的中文名、每回合从哪里开始。页面和「看内部」读它，引擎不读。',
      published.meta,
      edits.meta,
    )
    if (archive && archive.endsWith('.mjz')) {
      const bytes = await this.fileBytes(bundle, archive)
      const was = await readMjz(bytes)
      const now = edits.archives?.[archive] ?? {}
      for (const entry of [...new Set([...Object.keys(was), ...Object.keys(now)])]) {
        const text = now[entry] ?? was[entry] ?? ''
        files.push({
          name: entryName(archive, entry),
          what: '场景的模型（MJCF）：机器人、物体、关节、执行器、重力、时间步长。引擎按这个文件建模型。',
          text,
          published: was[entry] ?? null,
          // Too large to be worked on in a box on a page.
          where: text.length <= LARGEST_EDITABLE ? { kind: 'archive', archive, entry } : null,
        })
      }
      const others = binaryCount(bytes)
      if (others > 0) {
        files.push({
          name: `${archive.slice(archive.lastIndexOf('/') + 1)} 里的二进制文件`,
          text: `另有 ${others} 个二进制文件（网格、贴图等）。这里原样带着走，不改。`,
        })
      }
    } else if (archive) {
      files.push({
        name: archive.slice(archive.lastIndexOf('/') + 1),
        text: '模型是编译过的二进制文件，这里看不到内容，也改不了。',
      })
    }
    // The networks are not files of text: said once, under them all.
    files.push({
      name: '策略的网络（policy/*.onnx）与追踪出来的算子（mdp/ 下）',
      text: '训练时导出的二进制，不在这里改。要换一个网络，用顶栏的「载入本地 ONNX」。',
    })
    return {
      build_id: bundle.buildId,
      files,
      scene: { project_id: bundle.projectId, scene_id: bundle.sceneId, terminations: this.meta?.terminations ?? {} },
    }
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
    const reply: Reply = (response) => {
      const withId = { ...response, request_id: message.request_id }
      if (from === 'backend') this.transport.emit(withId)
      else this.transport.emitToPage(withId)
    }
    this.settled(message, reply).catch((error: unknown) => this.report(error, reply))
  }

  /**
   * A load asked for from inside the viewport — a person changing the scene's files — told
   * to the page as any other, and answered here once it is over: resolved when the scene is
   * up on what was asked for, rejected with what went wrong.
   */
  private ask(message: WsToHost): Promise<void> {
    const reply: Reply = (response) => this.transport.emitToPage(response)
    return this.settled(message, reply).catch((error: unknown) => {
      this.report(error, reply)
      throw error
    })
  }

  /** Runs the message once the one before it is done; rejects with what its handling threw. */
  private settled(message: WsToHost, reply: Reply): Promise<void> {
    // A tool call may run for seconds, and one runs at a time, on a queue of its own: a ping, a
    // pause or a load is not kept waiting behind an arm's journey.
    if (message.type === 'tool_call') {
      return this.tools
        .submit(message)
        .then((outcome) =>
          reply({
            type: 'tool_result',
            call_id: message.call_id,
            session_id: message.session_id,
            source: 'sim',
            ...outcome,
          }),
        )
    }
    const task = this.queue.then(() => this.dispatch(message, reply))
    this.queue = task.catch(() => undefined)
    return task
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
    // A bundle from a person's own files is unpacked here, once, and named as its zip names itself.
    if (message.bundle_file) message = { ...message, build_id: await this.takeBundle(message.bundle_file), bundle_file: undefined }
    const { edits, before } = this.askEdits(message)
    // Edits named in the message replace the ones kept for the bundle, and are kept from then
    // on: a later load that names none — a retry, a policy switch — finds them there.
    this.lastLoad = { ...message, edits: undefined }
    this.loading = true
    let up = false
    try {
      await this.loadScene(message, edits)
      up = true
    } catch (error) {
      // Said after the fact where the scene is up all the same: on its own policy, a person's
      // model having failed; on the files as they were, changed files having been refused.
      const saidLate = error instanceof SimHostError && error.code === 'own_policy_failed'
      if (saidLate) up = true
      if (!(error instanceof SimHostError) || error.code !== 'bad_edit') throw error
      // What to go on with: what was kept before this message asked for changes of its own. A
      // message that named none loaded what was kept, and that would not load: nothing is kept
      // then, and the scene runs as published — nobody is left with a bundle they cannot open.
      const back = message.edits === undefined ? {} : before
      this.keepEdits(message.build_id, back)
      this.status.show('改过的文件没能加载，正在放回原来的文件…')
      await this.loadScene(message, back)
      up = true
      throw hasEdits(before) && !hasEdits(back) ? new SimHostError('bad_edit', error.message, EDIT_FORGOTTEN) : error
    } finally {
      this.loading = false
      // "Retry" asks for the scene with its own policy: a file that did not go on is not sent again.
      if (this.lastLoad.policy_file && this.lastLoad.policy_file.name !== this.loaded?.info.policy_file?.name) {
        this.lastLoad = { ...this.lastLoad, policy_file: undefined }
      }
      if (up) this.shown = this.lastLoad
    }
  }

  /** The edits the message asks to load with; those kept for its bundle where it names none. */
  private askEdits(message: LoadRequest): { edits: BundleEdits; before: BundleEdits } {
    const before = this.kept.get(message.build_id) ?? {}
    if (message.edits === undefined) return { edits: before, before }
    const edits = message.edits === null ? {} : cleanEdits(message.edits)
    if (!this.keepEdits(message.build_id, edits)) {
      throw new SimHostError(
        'edits_unkept',
        '浏览器里存不下这些修改：这个页面的本地存储满了，或者被挡住了',
        '修改要存在这个浏览器里，下次打开才还在，所以这些修改没有应用。清掉一些网站数据再试。',
      )
    }
    return { edits, before }
  }

  /**
   * Keeps a bundle's changed files in the browser, in place of whatever was kept. False where
   * there was no room for them, and then nothing has changed.
   */
  private keepEdits(build: string, edits: BundleEdits): boolean {
    const had = this.kept.get(build)
    try {
      if (hasEdits(edits)) this.kept.set(build, edits)
      else this.kept.delete(build)
      if (this.kept.size > 0) localStorage.setItem(EDITS_KEY, JSON.stringify(Object.fromEntries(this.kept)))
      else localStorage.removeItem(EDITS_KEY)
      return true
    } catch {
      if (had) this.kept.set(build, had)
      else this.kept.delete(build)
      return false
    }
  }

  /**
   * Loads the first scene of a bundle a person picked, from their own files, on the scene's own
   * policy. The bundle is kept for as long as the page lives, under the name its zip gives it.
   */
  openBundle(file: File): Promise<void> {
    return file
      .arrayBuffer()
      .then((bytes) => this.ask({ type: 'load', build_id: '', project_id: null, scene_id: null, bundle_file: { name: file.name, bytes } }))
  }

  /**
   * Changes the scene's description files and loads the scene again on them. Each change
   * names a file and its new text, null being the file as published; null in place of all of
   * them puts every file of the bundle back.
   */
  applyEdits(changes: readonly FileEdit[] | null): Promise<void> {
    const { build_id } = this.needScene().info
    // Asked for as it was asked for: a project and a scene left to the bundle's default are
    // left so again, and so are the policy, the seed and a person's own model — so that what
    // the change does is seen against the episode before it.
    const shown = this.shown
    if (!shown || shown.build_id !== build_id) throw new SimHostError('no_scene', '这个场景不是这样加载进来的，改不了它的文件')
    const edits = changes === null ? null : mergeEdits(this.kept.get(build_id) ?? {}, changes)
    return this.ask({ ...shown, edits })
  }

  private async loadScene(message: LoadRequest, edits: BundleEdits): Promise<void> {
    // Whatever an agent had asked of the old scene is not carried into the new one.
    this.tools.abort()
    // The site's own copy of the bundle — `sim/<build_id>/` under whatever path the app itself is
    // at — unless the message says it is served from somewhere else.
    // …or from a person's own files, where the bundle was opened from them in this page.
    const local = this.local.get(message.build_id) ?? null
    const baseUrl = `${(message.base_path ?? `${import.meta.env.BASE_URL}sim/${message.build_id}/`).replace(/\/+$/, '')}/`
    const absolute = local === null ? new URL(baseUrl, window.location.href).href : null
    // Seeded before the load, because the first episode starts inside it.
    random.seed(message.seed ?? Number.NaN)

    // Each file of the bundle is read once per load, whoever asks: the manifest's reader, the
    // engine, the look taken at a changed archive.
    const fetched = new Map<string, Promise<ArrayBuffer>>()
    const bytes = (relPath: string): Promise<ArrayBuffer> => {
      let got = fetched.get(relPath)
      if (!got) {
        const own = local?.get(relPath)
        fetched.set(relPath, (got = own ? Promise.resolve(own.slice().buffer as ArrayBuffer) : fetchBytes(absolute ?? baseUrl, relPath)))
      }
      return got
    }
    const source: ByteSource = (relPath) => {
      // An archive with changed files is the published one, rewritten around them.
      const changed = edits.archives?.[relPath]
      return changed && Object.keys(changed).length > 0
        ? async () => rewriteMjz(await bytes(relPath), changed)
        : async () => bytes(relPath)
    }

    /** A document of the bundle: from the person's copy, or the site's; none where the bundle has none. */
    const document = async (name: string, what: string): Promise<string> =>
      local !== null
        ? new TextDecoder().decode(await bytes(name))
        : fetchText(`${baseUrl}${name}`, what).catch(async (error: unknown) => {
            // Not on the site: a bundle opened from a person's files does not outlive its page.
            // The site's index says which bundles it has where it says at all; a server that
            // answers otherwise for a file it has not (a development server answers 500) is read
            // by the index then.
            const said = reasonOf(error)
            // (`fetchText` says the status in parentheses of its own: full-width ones.)
            const status = /HTTP (\d+)）/.exec(said)?.[1]
            const known = message.base_path === undefined && status !== undefined ? await this.siteBundleNames() : null
            if (status === '404' || (known !== null && known.size > 0 && !known.has(message.build_id))) {
              throw new SimHostError(
                'no_bundle',
                `这个站点上没有场景包「${message.build_id}」。从本地打开的场景包只在打开它的那个页面里有效，刷新之后要重新打开。`,
              )
            }
            throw error
          })
    const [manifestText, metaText] = await Promise.all([
      document('manifest.json', '场景包的 manifest.json'),
      local !== null && !local.has('RoboSim.json') ? Promise.resolve(null) : document('RoboSim.json', '场景包的 RoboSim.json').catch(() => null),
    ])
    const published = { manifest: manifestText, meta: metaText }
    const manifest = edits.manifest === undefined ? JSON.parse(manifestText) : editedJson(edits.manifest, 'manifest.json')
    const catalog: Catalog = await (async () => {
      const reader = await loadManifestReader()
      try {
        return reader.parseManifest(manifest, source)
      } catch (error) {
        // The reader refuses paths outside the bundle and names it does not know: in a manifest
        // a person changed, that is the change's doing.
        if (edits.manifest === undefined) throw error
        throw new SimHostError('bad_edit', `改过的 manifest.json 引擎的清单读取器不接受：${reasonOf(error)}`, EDIT_FIX)
      }
    })()
    // What is asked for by id. In a manifest a person changed, something not being there is
    // the change's doing.
    const askedFor = <T>(find: () => T): T => {
      try {
        return find()
      } catch (error) {
        if (edits.manifest === undefined || !(error instanceof SimHostError)) throw error
        throw new SimHostError('bad_edit', `改过的 manifest.json 里找不到所要的：${error.message}`, EDIT_FIX)
      }
    }
    const project = askedFor(() =>
      message.project_id ? this.pick(catalog.projects, message.project_id, '工程') : catalog.projects[0],
    )
    if (!project) throw new SimHostError('empty_build', '这个场景包里没有工程')
    const sceneEntry = askedFor(() =>
      message.scene_id ? this.pick(project.scenes, message.scene_id, '场景') : project.scenes[0],
    )
    if (!sceneEntry) throw new SimHostError('empty_project', `工程「${project.name}」里没有场景`)
    // The Lab's own description: what a scene says of itself to the page. None at all, or
    // none that is JSON as published, is no description; one that is not JSON, when changed,
    // is refused.
    const build: unknown = edits.meta !== undefined ? editedJson(edits.meta, 'RoboSim.json') : publishedMeta(metaText)
    const sceneMeta = sceneDescription(build, project.id, sceneEntry.id)
    // Asked for by id; not asked for at all, the scene's own choice; null, none.
    const asked = message.policy_id === undefined ? (sceneMeta?.default_policy ?? null) : message.policy_id
    const policyEntry = askedFor(() => (asked ? this.pick(sceneEntry.policies, asked, '策略') : null))
    const described = policyEntry ? sceneMeta?.policies.find((policy) => policy.id === policyEntry.id) : undefined
    const role: PolicyRole | null = policyEntry ? (described?.role ?? 'policy') : null
    // What the page calls them, where it says; the bundle's own names otherwise.
    const sceneName = sceneMeta?.name ?? sceneEntry.name
    const policyName = described?.name ?? policyEntry?.name ?? null

    // Changed files go into the archive where they are, never beside what it has: the engine
    // takes the last XML at the archive's root for the model, so one added there would be
    // read in its place.
    const archive = archiveOf(manifest, project.id, sceneEntry.id)
    const archiveEdits = archive === null ? undefined : edits.archives?.[archive]
    let publishedFiles: Record<string, string> = {}
    if (archive !== null && archiveEdits && Object.keys(archiveEdits).length > 0) {
      publishedFiles = await readMjz(await bytes(archive))
      const unknown = Object.keys(archiveEdits).filter((entry) => !(entry in publishedFiles))
      if (unknown.length > 0) {
        const name = archive.slice(archive.lastIndexOf('/') + 1)
        throw new SimHostError(
          'bad_edit',
          `${name} 里没有「${unknown.join('、')}」：这里只改归档里已有的文件，不新增`,
          EDIT_FIX,
        )
      }
    }
    // Whether the scene that is showing is the one asked for.
    const sameScene =
      this.loaded !== null &&
      this.loaded.baseUrl === baseUrl &&
      this.loaded.projectId === project.id &&
      this.loaded.sceneId === sceneEntry.id
    // Changed files the engine reads: the model, or the policy's definition. On them the
    // scene is built again. So it is when there are none now but the scene that is showing
    // was built on some: they stay in its model and its policy until it is built again.
    const changed = edits.manifest !== undefined || Object.keys(archiveEdits ?? {}).length > 0
    const rebuild = changed || (sameScene && this.loaded?.rebuilt === true)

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
    // Held at an episode's end when its policy is changed, the scene goes on with the new
    // policy's first episode, as a scene newly loaded does; paused by hand, it stays paused.
    const standing = engine.getState()
    const resume = sameScene && standing.mdp.frozenBy != null
    this.status.show(`正在加载「${sceneName}」…`)
    /** Puts a policy in the engine: the scene built again around it, or else the policy swapped in place. */
    const install = async (policy: PolicyInput | null): Promise<void> => {
      sceneInput.policy = policy
      if (sameScene && !rebuild) await engine.setPolicy(policy)
      else await engine.loadScene(sceneInput)
    }
    /** Why the engine would not run what it was given. Changed files come first: the scene will be loaded again without what was changed since, which is for the caller to do. */
    const blame = (error: unknown): SimHostError =>
      changed
        ? new SimHostError('bad_edit', `改过的文件放进「${sceneName}」后引擎没能加载：${reasonOf(error)}`, EDIT_FIX)
        : this.loadFailed(sceneName, error)
    // Set when the slot took a person's own model and the engine could not run it: the scene
    // goes on with its own policy, and the page hears of the file once it is up.
    let failure: SimHostError | null = null
    try {
      await install(policyInput)
    } catch (error) {
      if (!own) throw blame(error)
      // What the file declares of itself fit; its graph did not. The engine keeps nothing of a
      // policy that fails, so the scene's own goes back in rather than none.
      failure = new SimHostError(
        'own_policy_failed',
        `「${own.shown.name}」放上了「${sceneName}」的策略位，引擎却没能运行它：${reasonOf(error)}`,
        '文件声明的输入输出是对的，问题在计算图里面。场景已经放回自己的策略在跑；换一个导出的文件再试。',
      )
      policyInput = bundled
      this.status.show(`「${own.shown.name}」没能运行，正在放回「${sceneName}」自己的策略…`)
      own = null
      try {
        await install(policyInput)
      } catch (again) {
        throw blame(again)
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
    // A scene built again comes up running, whatever it was: paused by hand, it is paused again.
    else if (rebuild && standing.phase === 'paused') engine.pause()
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
      edits: editedNames(edits, published, archive, publishedFiles),
      bundle: bundleAccount(build),
      local: local !== null,
    }
    this.loaded = { baseUrl: local === null ? baseUrl : `local:${message.build_id}/`, projectId: project.id, sceneId: sceneEntry.id, info, rebuilt: changed }
    this.bundle = {
      baseUrl: absolute ?? `local:${message.build_id}/`,
      buildId: message.build_id,
      projectId: project.id,
      sceneId: sceneEntry.id,
      published,
      edits,
      archive,
      local,
    }
    // The panel reads the files of the scene that is up now, and draws itself again for it.
    this.sceneFiles = null
    this.loads += 1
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
      demo: this.script !== null || this.demo !== null,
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
      edits: [...(this.loaded?.info.edits ?? [])],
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
