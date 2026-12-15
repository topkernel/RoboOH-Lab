/**
 * "看内部" — what lies under the viewport, for whoever asks why.
 *
 * A learner sees a robot move; here is the same moment as the numbers that made it: what the
 * policy was given and what it answered, what each command is set to, which end conditions hold,
 * where an arm was told to go against where it is and which of its joints are at their limits.
 * With them come the scene's own files — the model it runs on, the definition it was built from
 * — and the code that is running, which is this project's source read in as it is, not a copy
 * kept beside it.
 *
 * Nothing is interpreted beyond rounding and a bar drawn between two limits: where a hand falls
 * short of its goal the panel says how far, and leaves the reason to the joints it marks.
 */

import type { ArmSnapshot } from './ik'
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
}

export interface InternalsView {
  scene: SceneView | null
  loop: LoopView
  arms: { name: string; arm: ArmSnapshot; gripper: string | null }[]
}

/** A file of the scene bundle, as text. */
export interface SceneFile {
  name: string
  text: string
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
  private latest: InternalsView = { scene: null, loop: idleLoop(), arms: [] }
  private builtFor = ''
  private open = false
  private drawnAt = 0

  constructor(
    viewport: HTMLElement,
    private readonly view: () => InternalsView,
    private readonly files: () => Promise<SceneFile[]>,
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

  /** A scene was loaded, or is going away: what was drawn belongs to the one before. */
  sceneChanged(): void {
    this.builtFor = ''
  }

  private draw(now: number, force: boolean): void {
    if (!force && now - this.drawnAt < 200) return
    this.drawnAt = now
    this.latest = this.view()
    const view = this.latest
    const signature = [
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
      this.body.append(filesSection(this.files), codeSection())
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

function filesSection(files: () => Promise<SceneFile[]>): HTMLElement {
  const section = el('details', 'RoboSim-internals-section')
  section.append(el('summary', '', '场景文件：它运行的模型，和它由以生成的定义'))
  const holder = el('div')
  holder.append(el('p', 'RoboSim-internals-empty', '展开后读取…'))
  section.append(holder)
  section.addEventListener('toggle', () => {
    if (!section.open || holder.childElementCount > 1) return
    holder.replaceChildren()
    files()
      .then((list) => {
        holder.replaceChildren()
        if (list.length === 0) holder.append(el('p', 'RoboSim-internals-empty', '读不到场景文件'))
        for (const file of list) holder.append(fileDetails(file))
      })
      .catch((error: unknown) => {
        holder.replaceChildren(el('p', 'RoboSim-internals-empty is-failed', `读取失败：${String(error)}`))
      })
  })
  return section
}

function fileDetails(file: SceneFile): HTMLElement {
  const details = el('details', 'RoboSim-internals-file')
  details.append(el('summary', '', file.name), code(file.text.split('\n')))
  return details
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
