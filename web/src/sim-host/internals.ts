/**
 * "看内部" — what lies under the viewport, for whoever asks why.
 *
 * A learner sees a robot move; here is the same moment as the numbers that made it: what the
 * policy was given and what it answered, what each command is set to, which end conditions hold,
 * where an arm was told to go against where it is and which of its joints are at their limits.
 * With them come the scene's own files — the model it runs on, the definition it was built from
 * — which can be changed here, and the code that is running, which is this project's source
 * read in as it is, not a copy kept beside it.
 *
 * Nothing is interpreted beyond rounding and a bar drawn between two limits: where a hand falls
 * short of its goal the panel says how far, and leaves the reason to the joints it marks.
 */

import type { FileEdit, FileWhere } from '../shared/protocol'
import type { ArmSnapshot } from './ik'
import { manifestParameters, modelParameters, parseValues, replaceSpans, type Parameter, type Parameters } from './params'
import armsSource from './arms.ts?raw'
import hostSource from './host.ts?raw'
import ikSource from './ik.ts?raw'
import pluginsSource from './plugins.ts?raw'
import scriptsSource from './scripts.ts?raw'
import toolsSource from './tools.ts?raw'

/** One control step, as the Sim Host has it. */
export interface LoopView {
  running: boolean
  /** How the episode ended, where it is held on its last frame; null while it goes on. */
  heldBy: string | null
  episode: number
  /** Control steps since the episode began. */
  step: number
  time: number
  controlDt: number
  fps: number
  realTimeFactor: number
  policy: string | null
  obs: { names: string[]; values: number[] }
  action: { names: string[]; values: number[] }
  commands: { id: string; label: string; value: number; min: number; max: number }[]
  terminations: { name: string; label: string; active: boolean; timeOut: boolean }[]
}

/** The scene as it describes itself. */
export interface SceneView {
  key: string
  id: string
  name: string
  description: string
  robot: string | null
  policy: { id: string | null; name: string | null; role: string | null; action: string }
  simplifications: string[]
  reset: { summary: string; note?: string } | null
  /** The description files the scene runs on that a person changed, by name. */
  edits: string[]
}

export interface InternalsView {
  scene: SceneView | null
  loop: LoopView
  arms: { name: string; arm: ArmSnapshot; gripper: string | null }[]
  /** How many scenes have been loaded: what is drawn once per scene is drawn again for each. */
  loads: number
}

/** A file of the scene bundle, as text. */
export interface SceneFile {
  /** How it is named here: `manifest.json`, `scene.mjz 里的 scene.xml`. */
  name: string
  /** What it is to the scene, in a line. */
  what: string
  /** As the scene runs on it: as published, or as a person changed it. */
  text: string
  /** As the bundle was published with it; null where it was added here. */
  published: string | null
  /** Where it is, where it can be changed here; null where it cannot. */
  where: FileWhere | null
}

/** Something said of the bundle rather than shown from it: what cannot be changed here. */
export interface SceneNote {
  name: string
  text: string
}

export interface SceneFiles {
  build_id: string
  files: (SceneFile | SceneNote)[]
  /** Which scene of the bundle these are the files of, as the manifest names it, and what the
   * Lab calls each of its terminations: what finds the scene's part of the manifest. */
  scene: { project_id: string; scene_id: string; terminations: Record<string, string> }
}

/** A bundle saved from the page, as the scene runs on it. */
export interface SavedBundle {
  /** The file's name: the bundle's own with `.zip`. */
  name: string
  bytes: ArrayBuffer
  /** How many files are in it. */
  files: number
  /** The files a person changed, by name as the section shows them: in the saved bundle they are the published ones. */
  changed: string[]
}

/** What the Sim Host does with changes to the scene's files. */
export interface SceneEdits {
  /**
   * Changes files and loads the scene again. Each change names a file and its text, null
   * being the file as published; null for all of them puts every file of the bundle back.
   * Rejected with why, where the scene would not load with them — it then runs as before.
   */
  apply(changes: readonly FileEdit[] | null): Promise<void>
  /**
   * Packs the whole bundle as the scene runs on it, under a name of its own. Rejected with why
   * and the way back, where the name will not do; the scene runs as before either way.
   */
  saveBundle(buildId: string): Promise<SavedBundle>
  /**
   * Opens a bundle from a person's own files and loads its first scene, on its own policy.
   * Rejected with why where the file is not a bundle the scene would load from.
   */
  openBundle(file: File): Promise<void>
}

/**
 * What outlives the files section being drawn again, as it is whenever a scene is loaded:
 * a person's text that is not in effect yet, and how the last change went.
 */
class FileDrafts {
  /** Text typed and not in effect: `${build_id}|${where}` → text. */
  readonly typed = new Map<string, string>()
  /** How the last change went, in a line; null before any. */
  outcome: { ok: boolean; text: string } | null = null
  /** A change is being loaded. */
  pending = false
  /** Whether the section stands open, so that it stands open after the scene is loaded again. */
  open = false
  /** Groups of the parameter tables as a person left them, open or closed: `${file}|${group}`. */
  readonly openGroups = new Map<string, boolean>()
}

const fileKey = (build: string, where: FileWhere): string => `${build}|${JSON.stringify(where)}`

/** What "导出修改" writes and "导入修改" reads: the changed files of one bundle. */
const EDITS_FORMAT = 'RoboSim 场景描述文件的修改'

const reason = (error: unknown): string => (error instanceof Error ? error.message : String(error))
/** What an error says, with the way back the Sim Host sends with its refusals. */
const said = (error: unknown): string => {
  const fix = (error as { fix?: unknown } | null)?.fix
  return `${reason(error)}${typeof fix === 'string' && fix ? ` ${fix}` : ''}`
}

/** Offers a file to be kept: a link followed for its download, then let go. */
function download(blob: Blob, name: string): void {
  const link = el('a')
  link.href = URL.createObjectURL(blob)
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

function isWhere(value: unknown): value is FileWhere {
  const record = value && typeof value === 'object' ? (value as Record<string, unknown>) : null
  if (!record) return false
  if (record.kind === 'manifest' || record.kind === 'meta') return true
  return record.kind === 'archive' && typeof record.archive === 'string' && typeof record.entry === 'string'
}

/** An exported file read back: the changes in it, or in a line why it is not one of them. */
function readEdits(text: string, build: string): { where: FileWhere; text: string }[] | string {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch (error) {
    return `不是 JSON（${reason(error)}）`
  }
  const record = parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null
  if (!record || !Array.isArray(record.files)) return '不是「导出修改」写出来的文件'
  if (record.build_id !== build) return `是给场景包「${String(record.build_id)}」的，这里是「${build}」`
  const files: { where: FileWhere; text: string }[] = []
  for (const entry of record.files) {
    const item = entry && typeof entry === 'object' ? (entry as Record<string, unknown>) : null
    if (!item || !isWhere(item.where) || typeof item.text !== 'string') return '里有一项不是「哪个文件、什么文字」'
    files.push({ where: item.where, text: item.text })
  }
  return files
}

interface Source {
  file: string
  what: string
  text: string
}

/** The code the Sim Host runs for a scene, in the order a learner meets it. */
const SOURCES: Source[] = [
  { file: 'plugins.ts', what: '每个控制步看到的状态：观测项、指令项、回合的记录', text: pluginsSource },
  { file: 'arms.ts', what: '一个回合怎样算结束、每回合开始时怎样复位', text: armsSource },
  { file: 'ik.ts', what: '逆运动学：捏合点与工具俯仰 → 关节目标；夹爪与抓取', text: ikSource },
  { file: 'scripts.ts', what: '演示脚本：抓取放置、双臂叠毛巾', text: scriptsSource },
  { file: 'tools.ts', what: '对话指令的工具：move / hold / capture_scene / finish', text: toolsSource },
  { file: 'host.ts', what: '仿真宿主：帧循环、按键、回合上报', text: hostSource },
]

type Update = () => void

export class InternalsPanel {
  private readonly button: HTMLButtonElement
  private readonly drawer: HTMLElement
  private readonly body: HTMLElement
  private readonly updates: Update[] = []
  /** The view the sections read as they redraw; replaced at every draw, never mutated. */
  private latest: InternalsView = { scene: null, loop: idleLoop(), arms: [], loads: 0 }
  private builtFor = ''
  private open = false
  private drawnAt = 0
  private readonly drafts = new FileDrafts()

  constructor(
    viewport: HTMLElement,
    private readonly view: () => InternalsView,
    private readonly files: () => Promise<SceneFiles>,
    private readonly edits: SceneEdits,
    /** Told whenever the panel opens or closes, by whichever hand. */
    private readonly onChange: (open: boolean) => void = () => undefined,
  ) {
    this.button = el('button', 'RoboSim-internals-toggle', '看内部')
    this.button.type = 'button'
    this.button.title = '这一刻的数字、场景文件和正在运行的代码（快捷键 I）'
    this.button.setAttribute('aria-expanded', 'false')
    this.button.setAttribute('aria-controls', 'RoboSim-internals')
    this.button.addEventListener('click', () => this.toggle())

    const close = el('button', 'RoboSim-internals-close', '收起')
    close.type = 'button'
    close.addEventListener('click', () => this.hide())
    const head = el('header', 'RoboSim-internals-head')
    head.append(
      el('strong', '', '看内部'),
      el('p', 'RoboSim-internals-lead', '画面里正在发生的事，连同它的数字、场景文件和正在运行的代码。'),
      close,
    )
    this.body = el('div', 'RoboSim-internals-body')
    this.drawer = el('aside', 'RoboSim-internals')
    this.drawer.hidden = true
    this.drawer.id = 'RoboSim-internals'
    this.drawer.setAttribute('aria-label', '看内部')
    this.drawer.append(head, this.body)
    viewport.append(this.button, this.drawer)
  }

  /**
   * Leaves the panel without its button over the viewport: a page that embeds the Sim Host
   * offers the panel its own way, and keeps that corner for its own. The key still works.
   */
  hideButton(): void {
    this.button.hidden = true
  }

  get isOpen(): boolean {
    return this.open
  }

  toggle(): void {
    if (this.open) this.hide()
    else this.show()
  }

  show(): void {
    if (this.open) return
    this.open = true
    this.drawer.hidden = false
    this.button.classList.add('is-open')
    this.button.setAttribute('aria-expanded', 'true')
    this.draw(performance.now(), true)
    this.onChange(true)
  }

  hide(): void {
    if (!this.open) return
    this.open = false
    this.drawer.hidden = true
    this.button.classList.remove('is-open')
    this.button.setAttribute('aria-expanded', 'false')
    this.onChange(false)
  }

  /** Called every frame; draws at most five times a second. */
  tick(now: number): void {
    if (this.open) this.draw(now, false)
  }

  private draw(now: number, force: boolean): void {
    if (!force && now - this.drawnAt < 200) return
    this.drawnAt = now
    this.latest = this.view()
    const view = this.latest
    // `loads` first: whatever else changed, each load draws everything again, on the scene as
    // it stands after it.
    const signature = [
      view.loads,
      view.scene?.key ?? '',
      view.loop.obs.names.join(','),
      view.loop.action.names.join(','),
      view.loop.commands.map((command) => command.id).join(','),
      view.arms.map(({ name, arm }) => `${name}:${arm.joints.join(',')}`).join(';'),
    ].join('|')
    // The sections are built once per scene and then only have their values rewritten, so that
    // what a person has opened stays open. They are handed readers of the latest view, not the
    // view itself: a view drawn later is another object.
    if (signature !== this.builtFor) {
      this.builtFor = signature
      this.updates.length = 0
      this.body.replaceChildren()
      if (view.scene) this.body.append(sceneSection(view.scene))
      this.body.append(
        loopSection(
          () => this.latest.loop,
          this.updates,
        ),
      )
      view.arms.forEach((_, k) => {
        const read = () => this.latest.arms[k]
        this.body.append(
          armSection(
            () => read()?.name ?? '',
            () => read()?.arm,
            () => read()?.gripper ?? null,
            () => this.latest.loop.commands,
            this.updates,
          ),
        )
      })
      this.body.append(filesSection(this.files, this.edits, this.drafts, this.updates), codeSection())
    }
    for (const update of this.updates) update()
  }
}

/** What the loop section says before any scene is loaded. */
function idleLoop(): LoopView {
  return {
    running: false,
    heldBy: null,
    episode: 0,
    step: 0,
    time: 0,
    controlDt: 0,
    fps: 0,
    realTimeFactor: 0,
    policy: null,
    obs: { names: [], values: [] },
    action: { names: [], values: [] },
    commands: [],
    terminations: [],
  }
}

// -- the sections ----------------------------------------------------------------------------------

function sceneSection(scene: SceneView): HTMLElement {
  const section = el('details', 'RoboSim-internals-section')
  section.open = true
  section.append(el('summary', '', `场景：${scene.name}`))
  const facts: [string, string][] = [
    ['标识', `${scene.key}`],
    ['机器人', scene.robot ?? '（未写明）'],
    ['策略', describePolicy(scene.policy)],
    ['它做什么', scene.description],
    ['每回合开始', scene.reset?.summary ?? '（未写明）'],
    [
      '描述文件',
      scene.edits.length > 0 ? `改过 ${scene.edits.length} 个：${scene.edits.join('、')}` : '和发布时的一样',
    ],
  ]
  if (scene.reset?.note) facts.push(['要知道', scene.reset.note])
  section.append(factList(facts))
  if (scene.simplifications.length > 0) {
    const left = el('p', 'RoboSim-internals-label', '这个场景省略了什么')
    const list = el('ul', 'RoboSim-internals-list')
    for (const line of scene.simplifications) list.append(el('li', '', line))
    section.append(left, list)
  }
  return section
}

function describePolicy(policy: SceneView['policy']): string {
  if (!policy.id) return '不带策略：机器人只受物理约束'
  const name = policy.name ?? policy.id
  return policy.role === 'policy' ? `${name}（${policy.id}）` : `${name}：动作来自人的按键、演示脚本或对话指令，不来自网络`
}

function loopSection(read: () => LoopView, updates: Update[]): HTMLElement {
  const section = el('details', 'RoboSim-internals-section')
  section.open = true
  section.append(el('summary', '', '这一步：观测 → 策略 → 动作 → 物理 → 终止判定'))

  // The loop as five boxes, each saying what went through it.
  const boxes = el('div', 'RoboSim-internals-strip')
  const obs = el('span', 'RoboSim-internals-node')
  const policy = el('span', 'RoboSim-internals-node')
  const action = el('span', 'RoboSim-internals-node')
  const physics = el('span', 'RoboSim-internals-node')
  const ends = el('span', 'RoboSim-internals-node')
  for (const node of [obs, policy, action]) boxes.append(node, el('i', '', '→'))
  boxes.append(physics, el('i', '', '→'), ends)
  section.append(boxes)
  updates.push(() => {
    const loop = read()
    obs.textContent = `观测 ${loop.obs.values.length} 维`
    policy.textContent = loop.policy ? `策略 ${loop.policy}` : '没有策略'
    action.textContent = `动作 ${loop.action.values.length} 维`
    physics.textContent = `物理 ${loop.controlDt > 0 ? Math.round(1 / loop.controlDt) : '?'} Hz`
    const held = loop.terminations.filter((term) => term.active).map((term) => term.label)
    ends.textContent = held.length > 0 ? `终止判定：${held.join('、')}` : '终止判定：都不成立'
    ends.classList.toggle('is-on', held.length > 0)
  })

  const status = el('p', 'RoboSim-internals-status')
  section.append(status)
  updates.push(() => {
    const loop = read()
    const pace = loop.realTimeFactor > 0 ? ` · 实时 ×${loop.realTimeFactor.toFixed(2)}` : ''
    const standing = loop.heldBy
      ? `回合结束，停在最后一帧 — ${loop.heldBy}（R 键开始下一回合）`
      : loop.running
        ? '运行中'
        : '已暂停'
    status.textContent = `第 ${loop.episode} 回合 · 第 ${loop.step} 步 · ${loop.time.toFixed(2)} 秒 · ${standing} · ${
      Math.round(loop.fps)
    } fps${pace}`
    status.classList.toggle('is-paused', !loop.running)
  })

  const first = read()
  const width = (values: number[], names: string[]): number => (values.length > 0 ? values.length : names.length)
  section.append(
    vector(
      '观测：策略在这一步拿到的',
      () => read().obs.names,
      () => read().obs.values,
      width(first.obs.values, first.obs.names),
      updates,
    ),
  )
  section.append(
    vector(
      '动作：策略对上面的观测的回答',
      () => read().action.names,
      () => read().action.values,
      width(first.action.values, first.action.names),
      updates,
    ),
  )
  section.append(commandsTable(() => read().commands, updates))
  section.append(terminationsTable(() => read().terminations, updates))
  return section
}

/** The entries of a vector, named where the scene names them. */
function vector(
  title: string,
  readNames: () => string[],
  readValues: () => number[],
  rows: number,
  updates: Update[],
): HTMLElement {
  const block = el('div', 'RoboSim-internals-block')
  block.append(el('p', 'RoboSim-internals-label', title))
  const grid = table(['#', '含义', '值'], rows, 3)
  updates.push(() => {
    const names = readNames()
    const values = readValues()
    // As many rows as the policy was given or answered; a name for each where the scene has one.
    // A scene that records more than the policy of the moment outputs is not padded out.
    const count = values.length > 0 ? values.length : names.length
    for (let k = 0; k < count; k++) {
      grid.cells[k]?.[0]?.replaceChildren(el('span', '', String(k + 1)))
      grid.cells[k]?.[1]?.replaceChildren(el('span', '', names[k] ?? '—'))
      grid.cells[k]?.[2]?.replaceChildren(el('span', 'RoboSim-internals-num', number(values[k])))
    }
  })
  block.append(grid.root)
  return block
}

function commandsTable(read: () => LoopView['commands'], updates: Update[]): HTMLElement {
  const commands = read()
  const block = el('div', 'RoboSim-internals-block')
  block.append(el('p', 'RoboSim-internals-label', '指令项：按键、演示脚本和对话指令写的都是这些'))
  if (commands.length === 0) {
    block.append(el('p', 'RoboSim-internals-empty', '这个场景没有指令项'))
    return block
  }
  const grid = table(['指令', '此刻的值', '范围'], commands.length, 3)
  const bars = commands.map(({ min, max }) => bar(min, max))
  commands.forEach(({ min, max }, k) =>
    grid.cells[k]?.[2]?.append(
      bars[k] ?? el('span'),
      el('span', 'RoboSim-internals-bar-limits', `${limit(min)} … ${limit(max)}`),
    ),
  )
  updates.push(() => {
    read().forEach((command, k) => {
      grid.cells[k]?.[0]?.replaceChildren(el('span', '', `${command.label}（${command.id}）`))
      grid.cells[k]?.[1]?.replaceChildren(el('span', 'RoboSim-internals-num', number(command.value)))
      bars[k]?.set(command.value)
    })
  })
  block.append(grid.root)
  return block
}

function terminationsTable(read: () => LoopView['terminations'], updates: Update[]): HTMLElement {
  const block = el('div', 'RoboSim-internals-block')
  block.append(el('p', 'RoboSim-internals-label', '终止条件：任何一条成立，这一回合就结束'))
  if (read().length === 0) {
    block.append(el('p', 'RoboSim-internals-empty', '这个场景没有终止条件'))
    return block
  }
  const grid = table(['条件', '此刻'], read().length, 2)
  updates.push(() => {
    read().forEach((term, k) => {
      grid.cells[k]?.[0]?.replaceChildren(el('span', '', `${term.label}（${term.name}）`))
      const state = el('span', term.active ? 'is-on' : '', term.active ? '成立' : '不成立')
      grid.cells[k]?.[1]?.replaceChildren(state)
    })
  })
  block.append(grid.root)
  return block
}

function armSection(
  readName: () => string,
  read: () => ArmSnapshot | undefined,
  readGripper: () => string | null,
  readCommands: () => LoopView['commands'],
  updates: Update[],
): HTMLElement {
  const readCommand = () => readCommands().find((command) => command.id === readGripper())
  const section = el('details', 'RoboSim-internals-section')
  section.open = true
  const title = el('summary', '', '机械臂')
  section.append(title)
  updates.push(() => {
    title.textContent = `机械臂「${readName()}」：指令 → 逆运动学 → 关节`
  })

  const where = el('p', 'RoboSim-internals-fact')
  const direction = el('p', 'RoboSim-internals-fact')
  const grip = el('p', 'RoboSim-internals-fact')
  const short = el('p', 'RoboSim-internals-short')
  updates.push(() => {
    const arm = read()
    if (!arm) return
    where.replaceChildren(
      el('span', 'RoboSim-internals-label', '捏合点'),
      document.createTextNode(
        `目标 ${place(arm.goal.point)} · 实际 ${place(arm.pose.point)} · 相差 ${millimetres(arm.error.point)}`,
      ),
    )
    const asked = tilt(arm.goal.axis)
    const real = tilt(arm.pose.axis)
    direction.replaceChildren(
      el('span', 'RoboSim-internals-label', '工具'),
      document.createTextNode(
        `俯仰：指令 ${number(arm.command[3])}° · 实际 ${real.toFixed(1)}°（目标 ${asked.toFixed(1)}°）· 方向相差 ${degrees(arm.error.axis)}`,
      ),
    )
    const held = arm.held ? `捏着 ${arm.held}` : '空着'
    const ordered = readCommand()
    grip.replaceChildren(
      el('span', 'RoboSim-internals-label', '夹爪'),
      document.createTextNode(
        `指令 ${number(ordered?.value)} · 实际开度 ${Math.max(0, arm.opening).toFixed(2)}（0 合上，1 全开）· ${held}`,
      ),
    )
    const reached = arm.error.point <= 0.01 && arm.error.axis <= 0.1
    short.hidden = reached
  })
  const asked = el('p', 'RoboSim-internals-fact')
  updates.push(() => {
    const arm = read()
    if (!arm) return
    asked.replaceChildren(
      el('span', 'RoboSim-internals-label', '指令'),
      document.createTextNode(
        `x ${number(arm.command[0])} · y ${number(arm.command[1])} · z ${number(arm.command[2])} 米（相对底座）· 俯仰 ${number(arm.command[3])}°`,
      ),
    )
  })
  short.append(
    document.createTextNode('手没有到达目标。它停在能到的地方；差多少见上两行，顶着限位的关节在下面标出。'),
    el('span', 'RoboSim-internals-note', '这个臂竖直的工具只在贴近桌面时做得到，越靠近底座越要竖直。'),
  )
  section.append(where, direction, asked, grip, short, jointsTable(read, updates))
  return section
}

function jointsTable(read: () => ArmSnapshot | undefined, updates: Update[]): HTMLElement {
  const first = read()
  const block = el('div', 'RoboSim-internals-block')
  block.append(el('p', 'RoboSim-internals-label', '关节：逆运动学解出的目标，和伺服实际到达的位置'))
  const grid = table(['关节', '目标', '实际', '在行程里的位置（弧度）'], first?.joints.length ?? 0, 4)
  const bars = (first?.joints ?? []).map((_, k) => bar(first?.low[k] ?? 0, first?.high[k] ?? 0))
  ;(first?.joints ?? []).forEach((_, k) =>
    grid.cells[k]?.[3]?.append(
      bars[k] ?? el('span'),
      el('span', 'RoboSim-internals-bar-limits', `${limit(first?.low[k])} … ${limit(first?.high[k])}`),
    ),
  )
  updates.push(() => {
    const arm = read()
    if (!arm) return
    arm.joints.forEach((joint, k) => {
      const low = arm.low[k] ?? 0
      const high = arm.high[k] ?? 0
      const actual = arm.actual[k] ?? 0
      grid.cells[k]?.[0]?.replaceChildren(el('span', '', joint))
      grid.cells[k]?.[1]?.replaceChildren(el('span', 'RoboSim-internals-num', number(arm.target[k])))
      grid.cells[k]?.[2]?.replaceChildren(el('span', 'RoboSim-internals-num', number(actual)))
      bars[k]?.set(actual)
      // Within a degree of either end, the joint is as far as it goes.
      grid.cells[k]?.[0]?.classList.toggle('is-limit', actual <= low + 0.0175 || actual >= high - 0.0175)
    })
  })
  block.append(grid.root, el('p', 'RoboSim-internals-note', '标红的关节已经到了限位。角度的单位是弧度。'))
  return block
}

function filesSection(
  read: () => Promise<SceneFiles>,
  edits: SceneEdits,
  drafts: FileDrafts,
  updates: Update[],
): HTMLElement {
  const section = el('details', 'RoboSim-internals-section')
  // Open as it stood: a scene loaded again on its changed files draws the section anew.
  section.open = drafts.open
  section.append(el('summary', '', '场景文件：它运行的模型，和它由以生成的定义 — 能看，也能改'))
  const holder = el('div')
  const summary = el('p', 'RoboSim-internals-empty', '展开后读取…')
  holder.append(summary)
  section.append(holder)
  let asked = false
  const load = (): void => {
    if (asked) return
    asked = true
    read()
      .then((scene) => drawFiles(holder, scene, edits, drafts, updates))
      .catch((error: unknown) => {
        holder.replaceChildren(el('p', 'RoboSim-internals-empty is-failed', `读取失败：${String(error)}`))
      })
  }
  section.addEventListener('toggle', () => {
    drafts.open = section.open
    if (section.open) load()
  })
  if (drafts.open) load()
  return section
}

/**
 * The scene's files, each in a box of its own where it can be changed, and what is done with
 * the changes. What a person typed and has not had loaded yet outlives this drawing.
 */
function drawFiles(
  holder: HTMLElement,
  scene: SceneFiles,
  edits: SceneEdits,
  drafts: FileDrafts,
  updates: Update[],
): void {
  holder.replaceChildren()
  const build = scene.build_id
  const ask = el('button', 'RoboSim-internals-button is-primary', '应用并重新加载')
  const restore = el('button', 'RoboSim-internals-button', '全部恢复原样')
  const out = el('button', 'RoboSim-internals-button', '导出修改')
  const into = el('button', 'RoboSim-internals-button', '导入修改')
  const save = el('button', 'RoboSim-internals-button', '另存为场景包')
  const open = el('button', 'RoboSim-internals-button', '打开场景包')
  const opened = el('input')
  const picked = el('input')
  const outcome = el('p', 'RoboSim-internals-outcome')
  picked.type = 'file'
  picked.accept = '.json,application/json'
  picked.hidden = true
  picked.setAttribute('aria-label', '要导入的修改文件')
  opened.type = 'file'
  opened.accept = '.zip,application/zip'
  opened.hidden = true
  opened.setAttribute('aria-label', '要打开的场景包')
  const toolbar = el('div', 'RoboSim-internals-toolbar')
  toolbar.append(ask, restore, out, into, save, open, opened, picked)
  holder.append(
    el(
      'p',
      'RoboSim-internals-note is-lead',
      '这些是这个场景赖以运行的描述文件。每个文件上面的参数表列的是文件里有名字的数：在这里改，写进的是下面文件里的那几个字符，别处照旧；也可以直接在框里改。点「应用并重新加载」，场景就按改过的文件重新加载。修改保存在这个浏览器里（按场景包），下次打开还在，能导出成一份修改文件带到别处导入；「另存为场景包」则把整个场景包连同修改存成一个新的（zip），别人打开它就是改过的样子，不再有「已修改」。引擎不认的修改会被拒绝，场景照旧按改动之前的文件运行，原因写在下面。',
    ),
    toolbar,
    outcome,
  )
  // Read off the drafts as the view is: a scene loaded again draws this section anew before
  // the change has been fully said.
  updates.push(() => {
    ask.disabled = restore.disabled = out.disabled = into.disabled = save.disabled = open.disabled = drafts.pending
    outcome.textContent = drafts.outcome?.text ?? ''
    outcome.hidden = drafts.outcome === null
    outcome.classList.toggle('is-failed', drafts.outcome !== null && !drafts.outcome.ok)
  })

  const change = async (files: readonly FileEdit[] | null, done: string): Promise<void> => {
    drafts.pending = true
    drafts.outcome = { ok: true, text: '正在按这些文件重新加载场景…' }
    try {
      await edits.apply(files)
      drafts.outcome = { ok: true, text: done }
    } catch (error) {
      drafts.outcome = { ok: false, text: error instanceof Error ? error.message : String(error) }
    } finally {
      drafts.pending = false
    }
  }

  const boxes: { file: SceneFile; area: HTMLTextAreaElement; note: () => void }[] = []
  for (const file of scene.files) {
    if (!('where' in file)) {
      holder.append(el('p', 'RoboSim-internals-plain', `${file.name}：${file.text}`))
      continue
    }
    if (file.where === null) {
      // Read as it stands: too large to work on here, or put together from another file.
      const details = el('details', 'RoboSim-internals-file')
      details.append(el('summary', '', file.name), el('p', 'RoboSim-internals-note', file.what), code(file.text.split('\n')))
      holder.append(details)
      continue
    }
    const key = fileKey(build, file.where)
    const typed = drafts.typed.get(key)
    // Text that has come into effect is no longer a draft.
    if (typed !== undefined && typed === file.text) drafts.typed.delete(key)

    const area = el('textarea', 'RoboSim-internals-edit')
    area.value = typed ?? file.text
    area.spellcheck = false
    area.setAttribute('wrap', 'off')
    area.setAttribute('aria-label', file.name)
    const unsaved = el('span', 'RoboSim-internals-badge is-unsaved', '还没应用')
    const note = (): void => {
      const draft = area.value !== file.text
      unsaved.hidden = !draft
      if (draft) drafts.typed.set(key, area.value)
      else drafts.typed.delete(key)
    }
    area.addEventListener('input', note)
    note()
    const back = el('button', 'RoboSim-internals-button is-small', '改回发布时的内容')
    back.type = 'button'
    back.disabled = file.published === null
    back.addEventListener('click', () => {
      area.value = file.published ?? ''
      note()
    })
    const head = el('p', 'RoboSim-internals-filehead')
    head.append(el('strong', '', file.name))
    if (file.text !== file.published) head.append(el('span', 'RoboSim-internals-badge is-edited', '已修改'))
    head.append(unsaved, back)
    const box = el('div', 'RoboSim-internals-editfile')
    box.append(head, el('p', 'RoboSim-internals-note', file.what), area)
    // The file's parameters in a table of their own, above the file: what is typed there is
    // written into the file at the places the numbers have.
    const found = parametersOf(file, scene.scene)
    if (found) box.insertBefore(parameterTable(found, area, drafts, key), area)
    holder.append(box)
    boxes.push({ file, area, note })
  }

  ask.type = 'button'
  ask.addEventListener('click', () => {
    // What differs from what the scene runs on; text back to what was published puts the file back.
    const asked = boxes.flatMap(({ file, area }) =>
      file.where === null || area.value === file.text
        ? []
        : [{ where: file.where, text: area.value === file.published ? null : area.value }],
    )
    if (asked.length === 0) {
      drafts.outcome = { ok: true, text: '这些文件和场景正在用的一样，没有要应用的改动。' }
      return
    }
    void change(asked, `已按改过的 ${asked.length} 个文件重新加载。`)
  })
  restore.type = 'button'
  restore.addEventListener('click', () => {
    if (!window.confirm('把这个场景包里改过的描述文件全部改回发布时的内容，并重新加载场景？')) return
    for (const key of drafts.typed.keys()) {
      if (key.startsWith(`${build}|`)) drafts.typed.delete(key)
    }
    void change(null, '已全部改回发布时的文件，场景重新加载了。')
  })

  out.type = 'button'
  out.addEventListener('click', () => {
    // What is in effect, not what is typed: a box may hold text that was never applied.
    const files = scene.files.flatMap((file) =>
      'where' in file && file.where !== null && file.text !== file.published ? [{ where: file.where, text: file.text }] : [],
    )
    if (files.length === 0) {
      drafts.outcome = { ok: true, text: '没有改过的文件，没有什么可导出。' }
      return
    }
    const name = `${build}.edits.json`
    download(new Blob([JSON.stringify({ format: EDITS_FORMAT, build_id: build, files }, null, 2)], { type: 'application/json' }), name)
    drafts.outcome = {
      ok: true,
      text: `导出了 ${files.length} 个文件的修改：${name}${boxes.some(({ file, area }) => area.value !== file.text) ? '（框里还没应用的改动不在里面）' : ''}`,
    }
  })
  into.type = 'button'
  into.addEventListener('click', () => picked.click())

  /** While something is done with the bundle as a whole: said how it went at the end. */
  const altogether = async (doing: string, work: () => Promise<string>): Promise<void> => {
    drafts.pending = true
    drafts.outcome = { ok: true, text: doing }
    try {
      drafts.outcome = { ok: true, text: await work() }
    } catch (error) {
      drafts.outcome = { ok: false, text: said(error) }
    } finally {
      drafts.pending = false
    }
  }

  // The whole bundle as the scene runs on it, under a name of its own.
  save.type = 'button'
  save.title = '把整个场景包（模型、清单、策略的网络）连同你的修改存成一个 zip：别人打开它，看到的就是改过的样子'
  save.addEventListener('click', () => {
    const changed = scene.files.some((file) => 'where' in file && file.text !== file.published)
    const typed = window.prompt(
      '另存为场景包：给它起个名字（zip 里最外层文件夹的名字，放回站点时也是它的名字）。只能用字母、数字、点、横线和下划线，开头是字母或数字。',
      `${build}${changed ? '-edited' : '-copy'}`,
    )
    if (typed === null) return
    const id = typed.trim()
    void altogether('正在把这个场景包连同修改打成一个 zip…', async () => {
      const saved = await edits.saveBundle(id)
      download(new Blob([saved.bytes], { type: 'application/zip' }), saved.name)
      const size = saved.bytes.byteLength >= 1048576 ? `${(saved.bytes.byteLength / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(saved.bytes.byteLength / 1024))} KB`
      return `已另存为「${saved.name}」（${saved.files} 个文件，${size}）${
        saved.changed.length > 0 ? `，改过的 ${saved.changed.length} 个文件在里面已是改过的样子，打开它不再标「已修改」` : ''
      }。要给别人用：把解压出来的 \`${id}/\` 放进站点的 sim/ 目录，在 sim/index.json 的 builds 里加上 \`${id}\`，重新部署；或者点「打开场景包」在这个页面里打开这个 zip（只在这次打开期间有效）。`
    })
  })

  // A bundle from a person's own files: one saved here, or one come from elsewhere.
  open.type = 'button'
  open.title = '打开一个场景包（zip）：在这里保存的场景包，或者把一个场景包目录压成的 zip。它只在这个页面里有效，刷新之后要重新打开。'
  open.addEventListener('click', () => opened.click())
  opened.addEventListener('change', () => {
    const file = opened.files?.[0]
    // Cleared, so that picking the same file again asks again.
    opened.value = ''
    if (!file) return
    void altogether('正在打开场景包…', async () => {
      await edits.openBundle(file)
      return `已打开场景包「${file.name}」。它来自你的文件，只在这个页面里有效；它的文件在上面，和发布时的一样，没有修改。`
    })
  })
  picked.addEventListener('change', () => {
    const file = picked.files?.[0]
    // Cleared, so that picking the same file again asks again.
    picked.value = ''
    if (file) {
      void file.text().then((text) => importEdits(text, file.name))
    }
  })
  /** Puts a file's changes into the boxes and applies them; what is refused stays in its box to be mended. */
  const importEdits = async (text: string, name: string): Promise<void> => {
    const files = readEdits(text, build)
    if (typeof files === 'string') {
      drafts.outcome = { ok: false, text: `「${name}」导入不了：${files}` }
      return
    }
    for (const { where, text } of files) {
      const box = boxes.find(({ file }) => file.where !== null && fileKey(build, file.where) === fileKey(build, where))
      if (box) {
        box.area.value = text
        box.note()
      }
    }
    await change(files, `导入了 ${files.length} 个文件的修改，场景按它们重新加载。`)
  }
}

/** What a file's parameters are read from its text as; null where it has none that are named. */
function parametersOf(file: SceneFile, scene: SceneFiles['scene']): ((text: string) => Parameters) | null {
  if (file.where === null) return null
  if (file.where.kind === 'manifest') {
    return (text) => manifestParameters(text, scene.project_id, scene.scene_id, scene.terminations)
  }
  // An archive's text that is a model. Anything else in it is shown as it is.
  if (file.where.kind === 'archive') return (text) => (/^\s*(<\?xml|<!--|<mujoco)/.test(text) ? { parameters: modelParameters(text) } : { parameters: [] })
  return null
}

/** One row of a parameter table: what it says, and the box it is changed in. */
interface ParamRow {
  parameter: Parameter
  input: HTMLInputElement
}

/** What the boxes' hints are named by, for a box to say which is its own. */
let hints = 0

/** The parameters of a list, by id: they are unique, and the table's rows are grouped, not in the list's order. */
const byId = (list: Parameter[]): Map<string, Parameter> => new Map(list.map((own) => [own.id, own]))

/** Whether a table built for the old list stands for the new: the same rows, whatever their order. */
const sameRows = (next: Map<string, Parameter>, rows: ParamRow[]): boolean =>
  next.size === rows.length && rows.every(({ parameter: had }) => {
    const own = next.get(had.id)
    return own !== undefined && own.label === had.label && own.group === had.group && own.locked === had.locked
  })

/**
 * A file's parameters as a table to change them from, as the element to put above the file's box.
 * A value typed here is written into the box at the place the old one has, as if typed there —
 * the draft is noted, nothing is in effect until the scene is loaded again — and the table follows
 * what the box then says. What is typed in the box by hand is followed too: the rows are rewritten
 * where they are the same rows, and drawn anew where the file no longer has the same parameters.
 */
function parameterTable(
  read: (text: string) => Parameters,
  area: HTMLTextAreaElement,
  drafts: FileDrafts,
  /** The file's key in this bundle, for what a person opened and closed. */
  key: string,
): HTMLElement {
  const holder = el('div', 'RoboSim-internals-params')
  let rows: ParamRow[] = []
  let timer = 0
  /** The box's `input` is one of ours, not a person's typing. */
  let fromForm = false

  const typed = (row: ParamRow): void => {
    const count = row.parameter.tokens.length
    const tokens = parseValues(row.input.value, count)
    if (tokens === null) {
      row.input.classList.add('is-invalid')
      row.input.setAttribute('aria-invalid', 'true')
      row.input.title = `要 ${count} 个数，用空格隔开`
      return
    }
    row.input.classList.remove('is-invalid')
    row.input.removeAttribute('aria-invalid')
    row.input.title = row.parameter.note ?? ''
    if (tokens.join(' ') === row.parameter.tokens.join(' ')) return
    const top = area.scrollTop
    const left = area.scrollLeft
    fromForm = true
    try {
      area.value = replaceSpans(area.value, row.parameter.spans, tokens)
      area.dispatchEvent(new Event('input', { bubbles: true }))
    } finally {
      fromForm = false
    }
    area.scrollTop = top
    area.scrollLeft = left
    follow()
  }

  const draw = (found: Parameters): void => {
    holder.replaceChildren()
    rows = []
    holder.hidden = found.parameters.length === 0
    const groups = new Map<string, Parameter[]>()
    for (const own of found.parameters) groups.set(own.group, [...(groups.get(own.group) ?? []), own])
    for (const [group, list] of groups) {
      // Many rows are folded until asked for; what a person opened or closed stays as they left it.
      const own = `${key}|${group}`
      const details = el('details', 'RoboSim-internals-params-group')
      const left = drafts.openGroups.get(own)
      details.open = left !== undefined ? left : list.length <= 10
      // The state set here is not a person's doing: it is said of the group once it has settled.
      let settling = true
      details.addEventListener('toggle', () => {
        if (!settling) drafts.openGroups.set(own, details.open)
      })
      window.setTimeout(() => {
        settling = false
      }, 0)
      details.append(el('summary', '', `${group}（${list.length}）`))
      const grid = table(['参数', '值', '单位'], list.length, 3)
      list.forEach((parameter, k) => {
        const cells = grid.cells[k] ?? []
        const label = el('span', parameter.note ? 'is-noted' : '', parameter.label)
        label.title = parameter.note ?? ''
        cells[0]?.append(label)
        const input = el('input', 'RoboSim-internals-param')
        input.type = 'text'
        input.value = parameter.tokens.join(' ')
        input.spellcheck = false
        input.setAttribute('aria-label', parameter.label)
        const row: ParamRow = { parameter, input }
        if (parameter.locked) {
          input.disabled = true
          input.title = parameter.locked
          const badge = el('span', 'RoboSim-internals-badge is-locked', '不起作用')
          badge.title = parameter.locked
          cells[1]?.append(input, badge)
        } else {
          input.title = parameter.note ?? ''
          input.addEventListener('input', () => typed(row))
          // Left alone, a box shows the file's value: what was typed there and not written
          // goes with the typing.
          input.addEventListener('blur', () => {
            input.value = row.parameter.tokens.join(' ')
            input.title = row.parameter.note ?? ''
            input.classList.remove('is-invalid')
            input.removeAttribute('aria-invalid')
          })
          cells[1]?.append(input)
        }
        if (parameter.hint) {
          const hint = el('small', 'RoboSim-internals-hint', parameter.hint)
          hint.id = `RoboSim-param-hint-${++hints}`
          input.setAttribute('aria-describedby', hint.id)
          cells[1]?.append(hint)
        }
        cells[2]?.append(el('span', 'RoboSim-internals-unit', parameter.unit ?? ''))
        rows.push(row)
      })
      details.append(grid.root)
      holder.append(details)
    }
    for (const line of found.notes ?? []) holder.append(el('p', 'RoboSim-internals-note', line))
  }

  /** Reads the box again: the same rows are only re-said, others are drawn anew. */
  const follow = (): void => {
    const found = read(area.value)
    const next = byId(found.parameters)
    if (!sameRows(next, rows)) {
      draw(found)
      return
    }
    rows.forEach((row) => {
      row.parameter = next.get(row.parameter.id) ?? row.parameter
      row.input.classList.remove('is-invalid')
      row.input.removeAttribute('aria-invalid')
      // A box someone is typing in shows what they typed; it is the file's value already.
      if (document.activeElement !== row.input) row.input.value = row.parameter.tokens.join(' ')
    })
  }

  area.addEventListener('input', () => {
    if (fromForm) return
    window.clearTimeout(timer)
    timer = window.setTimeout(follow, 250)
  })
  draw(read(area.value))
  return holder
}

function codeSection(): HTMLElement {
  const section = el('details', 'RoboSim-internals-section')
  section.append(el('summary', '', '正在运行的代码：就是这个仓库里的源文件'))
  section.append(
    el('p', 'RoboSim-internals-note', '按原样读入，没有另抄一份。文件在 web/src/sim-host/ 下，带行号。'),
  )
  for (const source of SOURCES) {
    const details = el('details', 'RoboSim-internals-file')
    details.append(
      el('summary', '', `${source.file}　${source.what}`),
      code(source.text.replace(/\n$/, '').split('\n')),
    )
    section.append(details)
  }
  return section
}

// -- small parts -----------------------------------------------------------------------------------

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

function factList(facts: [string, string][]): HTMLElement {
  const list = el('dl', 'RoboSim-internals-facts')
  for (const [term, detail] of facts) list.append(el('dt', '', term), el('dd', '', detail))
  return list
}

interface Grid {
  root: HTMLTableElement
  cells: HTMLTableCellElement[][]
}

/** An empty table with a head row and so many rows of so many cells. */
function table(head: string[], rows: number, columns: number): Grid {
  const root = el('table', 'RoboSim-internals-table')
  const headRow = el('tr')
  for (const title of head) {
    const th = el('th', '', title)
    th.scope = 'col'
    headRow.append(th)
  }
  root.append(headRow)
  const cells: HTMLTableCellElement[][] = []
  for (let r = 0; r < rows; r++) {
    const row = el('tr')
    const line: HTMLTableCellElement[] = []
    for (let c = 0; c < columns; c++) {
      const cell = el('td')
      line.push(cell)
      row.append(cell)
    }
    cells.push(line)
    root.append(row)
  }
  return { root, cells }
}

/** A line between two limits, with a mark for where a value is on it. */
interface Mark extends HTMLElement {
  set(value: number): void
}

function bar(low: number, high: number): Mark {
  const track = el('span', 'RoboSim-internals-bar') as Mark
  const mark = el('i')
  track.append(mark)
  track.set = (value: number) => {
    const span = high - low
    const at = span > 0 ? Math.min(1, Math.max(0, (value - low) / span)) : 0.5
    mark.style.left = `${at * 100}%`
  }
  return track
}

/** The ends of a range, to two places: close enough to see where a bar begins and ends. */
function limit(value: number | undefined): string {
  return value === undefined || !Number.isFinite(value) ? '—' : value.toFixed(2).replace('-0.00', '0.00')
}

/** A number as a person reads it: no trailing zeros, and never "-0". */
function number(value: number | undefined): string {
  if (value === undefined || !Number.isFinite(value)) return '—'
  const digits = Math.abs(value) >= 100 ? 1 : Math.abs(value) >= 10 ? 2 : Math.abs(value) >= 1 ? 3 : 4
  const shown = value.toFixed(digits)
  return shown === `-${(0).toFixed(digits)}` ? (0).toFixed(digits) : shown
}

const RAD = 180 / Math.PI

const place = (p: readonly number[]): string => `(${number(p[0])}, ${number(p[1])}, ${number(p[2])})`
const millimetres = (metres: number): string => `${(metres * 1000).toFixed(1)} 毫米`
const degrees = (radians: number): string => `${(radians * RAD).toFixed(1)}°`
/** How far a direction is from level, looking down: 0 level, 90 straight down. */
const tilt = (axis: readonly number[]): number => (Math.asin(Math.min(1, Math.max(-1, -(axis[2] ?? 0)))) * RAD)

/** Lines with their numbers, as one block of text. */
function code(lines: string[]): HTMLElement {
  const width = String(lines.length).length
  const pre = el('pre', 'RoboSim-internals-code')
  pre.textContent = lines.map((line, k) => `${String(k + 1).padStart(width)}  ${line}`).join('\n')
  return pre
}
