/**
 * A lesson's 讲义 and the experiment it ends in.
 *
 * A lesson is one Markdown file under `content/lessons/NN-name.md`, shown as it is written.
 * Three things in it are this page's own:
 *
 * - the block at the top, between two `---` lines: what a student leaves with, and the time;
 * - a line `::paper …` : one paper, drawn as a card;
 * - a block fenced as ```lab : the experiment, in JSON — a list of steps. A step says what to
 *   do, what a button can do for the person (`do`), and what the Sim Host must report for the
 *   step to count (`expect`). A step with nothing to expect is done by hand, and said so.
 *
 * What is expected is checked against what the Sim Host last said (design §4.5: the UI trusts
 * only that), never against what the page did. Nothing here looks at the page: it is read and
 * judged in Node as well.
 */

import { marked } from 'marked'

export type Panel = 'command' | 'flow' | 'scene' | 'keys'

export const PANEL_NAME: Record<Panel, string> = { command: '一句话指挥', flow: '链路', scene: '场景', keys: '按键' }

/** What a button does in the bench for one step. */
export interface Do {
  /** A scene to open in the viewport, by its id — `build/scene` where two share an id. */
  scene?: string
  /** The policy to put in the scene's slot, by its id. */
  policy?: string
  /** Switch the scene's built-in demonstration on, or off. */
  demo?: boolean
  /** A panel to bring up. */
  panel?: Panel
  /** Open the panel over the viewport, or close it. */
  internals?: boolean
  /** A new episode. */
  reset?: boolean
  /** Start the simulation, or pause it. */
  play?: boolean
  /** An instruction, run as the command panel runs one. */
  instruction?: string
}

/** What the Sim Host must report for a step to count. All of it. */
export interface Expect {
  scene?: string
  policy?: string
  /** The scene's built-in demonstration is on, or off. */
  demo?: boolean
  /** An episode ended this way — by the name of its termination — since the step began. */
  endedBy?: string
  /** The picture is held on an episode's last frame. */
  held?: boolean
  running?: boolean
  internals?: boolean
  panel?: Panel
  /** At least this many control steps into the episode. */
  steps?: number
  /** At least this many description files changed. */
  edits?: number
  /** An instruction was run since the step began. */
  asked?: boolean
  /** The instruction this step ran was carried to its finish: the plan called `finish`, and the Sim
   *  Host answered. What it claimed there is the plan's own word; the task's success is the scene's. */
  finished?: boolean
  /** The keys were used in the viewport since the step began. */
  typed?: boolean
}

export interface Step {
  /** What to do and what to look at: Markdown, a line or two. */
  text: string
  do?: Do
  /** Absent, or empty: the step is a person's own word that it is done. */
  expect?: Expect
}

export interface Lab {
  /** What the experiment is called. */
  title?: string
  steps: Step[]
}

/** A paper, or a document a lesson treats as one, as a lesson names it. */
export interface Paper {
  title: string
  /** What to call it above the title: a paper unless said otherwise. */
  what?: string
  who?: string
  when?: string
  /** An arXiv identifier; linked to the abstract. */
  arxiv?: string
  /** Somewhere else it can be read. */
  link?: string
  /** What it says, in a sentence or two. */
  says?: string
}

export type Part =
  | { kind: 'text'; html: string }
  | { kind: 'paper'; paper: Paper }
  | { kind: 'lab'; lab: Lab; at: number }
  /** Something in the file that does not read, said where it is. */
  | { kind: 'problem'; text: string }

export interface LessonText {
  number: number
  /** What a student leaves with: the outline's "本讲成果". */
  outcome: string
  /** How long it takes, as the file says: "讲授 10 分钟 · 上机 18 分钟". */
  time: string
  parts: Part[]
  /** The second-level headings, as a contents list. */
  contents: string[]
  /** What would not read in the file, and where: empty when all is well. */
  problems: string[]
}

// ── what the Sim Host said, and whether that is what was expected ────────────────────────

/** What the bench knows at a moment, all of it from the Sim Host's messages. */
export interface Facts {
  scene: { build: string; id: string } | null
  /** The policy in the scene's slot; a person's own model is `__own__`. */
  policy: string | null
  running: boolean
  held: boolean
  internals: boolean
  panels: Panel[]
  /** Whether the scene's built-in demonstration is on. */
  demo: boolean
  steps: number
  edits: number
  /** How many instructions were run, carried to their finish, episodes ended and keys used since the page opened. */
  runs: number
  finishes: number
  ends: number
  typed: number
  /** How the episode that ended last was ended, by its termination's name; null since a load. */
  ended: string | null
}

const isScene = (want: string, have: Facts['scene']): boolean => {
  if (!have) return false
  const cut = want.indexOf('/')
  return cut < 0 ? have.id === want : want.slice(0, cut) === have.build && want.slice(cut + 1) === have.id
}

/** What an expectation still waits for, given the Sim Host's last word and its word when the step began. */
export function unmet(expect: Expect, now: Facts, since: Facts): (keyof Expect)[] {
  const out: (keyof Expect)[] = []
  if (expect.scene !== undefined && !isScene(expect.scene, now.scene)) out.push('scene')
  if (expect.policy !== undefined && now.policy !== expect.policy) out.push('policy')
  if (expect.demo !== undefined && now.demo !== expect.demo) out.push('demo')
  if (expect.endedBy !== undefined && !(now.ends > since.ends && now.ended === expect.endedBy)) out.push('endedBy')
  if (expect.held !== undefined && now.held !== expect.held) out.push('held')
  if (expect.running !== undefined && now.running !== expect.running) out.push('running')
  if (expect.internals !== undefined && now.internals !== expect.internals) out.push('internals')
  if (expect.panel !== undefined && !now.panels.includes(expect.panel)) out.push('panel')
  if (expect.steps !== undefined && now.steps < expect.steps) out.push('steps')
  if (expect.edits !== undefined && now.edits < expect.edits) out.push('edits')
  if (expect.asked !== undefined && expect.asked !== now.runs > since.runs) out.push('asked')
  if (expect.finished !== undefined && expect.finished !== now.finishes > since.finishes) out.push('finished')
  if (expect.typed !== undefined && expect.typed !== now.typed > since.typed) out.push('typed')
  return out
}

export const met = (expect: Expect, now: Facts, since: Facts): boolean => unmet(expect, now, since).length === 0

/** A step the Sim Host's word settles, or one a person settles by hand. */
export const byHand = (step: Step): boolean => step.expect === undefined || Object.keys(step.expect).length === 0

// ── names: what the bench calls things, so that a button says it in the scene's own words ────

export interface Names {
  /** A scene's name; null where the lab has no scene of that id. */
  scene(id: string): string | null
  policy(id: string): string | null
  /** How the scene words one of its terminations. */
  termination(id: string): string
}

/** What the button of a step does, in order, each in a few words. */
export function doLabels(doing: Do, names: Names): string[] {
  const out: string[] = []
  if (doing.scene !== undefined) out.push(`打开「${names.scene(doing.scene) ?? doing.scene}」`)
  if (doing.policy !== undefined) out.push(`换上策略「${names.policy(doing.policy) ?? doing.policy}」`)
  if (doing.demo !== undefined) out.push(doing.demo ? '打开演示模式' : '关闭演示模式')
  if (doing.panel !== undefined) out.push(`打开「${PANEL_NAME[doing.panel]}」面板`)
  if (doing.internals !== undefined) out.push(doing.internals ? '打开看内部' : '收起看内部')
  if (doing.reset) out.push('重置')
  if (doing.play !== undefined) out.push(doing.play ? '运行' : '暂停')
  if (doing.instruction !== undefined) out.push(`运行「${doing.instruction}」`)
  return out
}

const quote = (want: string | undefined, have: (id: string) => string | null): string => (want === undefined ? '' : `「${have(want) ?? want}」`)

/** What was observed once a step is met: the expectation, said as a fact. */
export function observed(expect: Expect, now: Facts, names: Names): string[] {
  const out: string[] = []
  if (expect.scene !== undefined) out.push(`视口里是${quote(expect.scene, names.scene)}`)
  if (expect.policy !== undefined) out.push(`策略是${quote(expect.policy, names.policy)}`)
  if (expect.demo !== undefined) out.push(expect.demo ? '演示模式开着' : '演示模式关着')
  if (expect.endedBy !== undefined) out.push(`回合由「${names.termination(expect.endedBy)}」结束`)
  if (expect.held !== undefined) out.push(expect.held ? '画面停在最后一帧' : '画面没有停在回合末尾')
  if (expect.running !== undefined) out.push(expect.running ? '仿真在运行' : '仿真没在运行')
  if (expect.internals !== undefined) out.push(expect.internals ? '「看内部」开着' : '「看内部」收着')
  if (expect.panel !== undefined) out.push(`「${PANEL_NAME[expect.panel]}」面板开着`)
  if (expect.steps !== undefined) out.push(`已走 ${now.steps} 步`)
  if (expect.edits !== undefined) out.push(`描述文件改了 ${now.edits} 处`)
  if (expect.asked) out.push('指令运行过了')
  if (expect.finished) out.push('指令跑完了')
  if (expect.typed) out.push('键盘用过了')
  return out
}

/** What a step still waits for, in the order it was written. */
export function waiting(expect: Expect, lacks: (keyof Expect)[], names: Names): string[] {
  const out: string[] = []
  for (const key of lacks) {
    const want = expect[key]
    switch (key) {
      case 'scene':
      case 'policy':
        out.push(`${key === 'scene' ? '视口里是' : '策略是'}${quote(want as string, key === 'scene' ? names.scene : names.policy)}`)
        break
      case 'demo':
        out.push(want ? '演示模式打开' : '演示模式关闭')
        break
      case 'endedBy':
        out.push(`一个回合由「${names.termination(want as string)}」结束`)
        break
      case 'held':
        out.push(want ? '画面停在最后一帧' : '开始下一个回合')
        break
      case 'running':
        out.push(want ? '仿真在运行' : '仿真暂停')
        break
      case 'internals':
        out.push(want ? '「看内部」打开' : '「看内部」收起')
        break
      case 'panel':
        out.push(`打开「${PANEL_NAME[want as Panel]}」面板`)
        break
      case 'steps':
        out.push(`这一回合走满 ${String(want)} 步`)
        break
      case 'edits':
        out.push(`至少改 ${String(want)} 处描述文件`)
        break
      case 'asked':
        out.push(want ? '运行一次指令' : '先不运行指令')
        break
      case 'typed':
        out.push(want ? '在画面里用一次键盘' : '先不用键盘')
        break
      case 'finished':
        out.push(want ? '等这一步运行的指令跑完' : '不等指令跑完')
        break
    }
  }
  return out
}

// ── reading a lesson's file ──────────────────────────────────────────────────────────────

type Kind = 'text' | 'flag' | 'count' | 'panel'
const SHAPE: Record<Kind, { takes: (value: unknown) => boolean; says: string }> = {
  text: { takes: (value): value is string => typeof value === 'string' && value.trim() !== '', says: '一个字符串，用双引号括起来' },
  flag: { takes: (value): value is boolean => typeof value === 'boolean', says: 'true 或 false' },
  count: { takes: (value): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0, says: '一个不小于 0 的数' },
  panel: { takes: (value): value is Panel => typeof value === 'string' && value in PANEL_NAME, says: 'command、flow、scene、keys 之一' },
}

const DO: Record<keyof Do, Kind> = { scene: 'text', policy: 'text', demo: 'flag', panel: 'panel', internals: 'flag', reset: 'flag', play: 'flag', instruction: 'text' }
const EXPECT: Record<keyof Expect, Kind> = {
  scene: 'text',
  policy: 'text',
  demo: 'flag',
  endedBy: 'text',
  held: 'flag',
  running: 'flag',
  internals: 'flag',
  panel: 'panel',
  steps: 'count',
  edits: 'count',
  asked: 'flag',
  finished: 'flag',
  typed: 'flag',
}
const PAPER: Record<keyof Paper, Kind> = { what: 'text', title: 'text', who: 'text', when: 'text', arxiv: 'text', link: 'text', says: 'text' }

const record = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

/** Whether a step's `do` or `expect` is shaped as it must be; a string saying where it is not. */
function shaped(value: unknown, shape: Record<string, Kind>, where: string): string | null {
  if (!record(value)) return `${where} 要是一个对象，用花括号括起来`
  for (const [key, want] of Object.entries(value)) {
    const kind = key in shape ? shape[key as keyof typeof shape] : undefined
    if (kind === undefined) return `${where} 里没有「${key}」这一项`
    if (!SHAPE[kind].takes(want)) return `${where} 里的「${key}」要是 ${SHAPE[kind].says}`
  }
  return null
}

/** The text of a ```lab block, read; or what is wrong with it. */
export function readLab(text: string): Lab | string {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch (error) {
    return `不是合法的 JSON：${error instanceof Error ? error.message : String(error)}`
  }
  if (!record(parsed)) return '要是一个对象，用花括号括起来'
  for (const key of Object.keys(parsed)) {
    if (key !== 'title' && key !== 'steps') return `实验块里没有「${key}」这一项`
  }
  if (parsed.title !== undefined && typeof parsed.title !== 'string') return '「title」要是一句话'
  if (!Array.isArray(parsed.steps) || parsed.steps.length === 0) return '要有一列 steps，至少一步'
  const steps: Step[] = []
  for (const [k, raw] of parsed.steps.entries()) {
    const where = `第 ${k + 1} 步`
    if (!record(raw) || typeof raw.text !== 'string' || raw.text.trim() === '') return `${where} 要有一句 text`
    for (const key of Object.keys(raw)) {
      if (key !== 'text' && key !== 'do' && key !== 'expect') return `${where} 里没有「${key}」这一项`
    }
    // Nothing asked of the step is fine: it is only a wrongly shaped ask that does not read.
    const wrong = (raw.do === undefined ? null : shaped(raw.do, DO, `${where}的 do`)) ?? (raw.expect === undefined ? null : shaped(raw.expect, EXPECT, `${where}的 expect`))
    if (wrong) return wrong
    steps.push({ text: raw.text, do: raw.do as Do | undefined, expect: raw.expect as Expect | undefined })
  }
  return { ...(parsed.title === undefined ? {} : { title: parsed.title }), steps }
}

const ATTRIBUTE = /([A-Za-z]+)="([^"]*)"/g

/** A `::paper` line, read; or what is wrong with it. */
export function readPaper(line: string): Paper | string {
  const paper: Record<string, string> = {}
  for (const [, key, value] of line.matchAll(ATTRIBUTE)) if (key !== undefined) paper[key] = value ?? ''
  if (paper.title === undefined) return '::paper 这一行要有 title="题目"'
  for (const [key, value] of Object.entries(paper)) {
    const kind = key in PAPER ? PAPER[key as keyof Paper] : undefined
    if (kind === undefined) return `::paper 没有「${key}」这一项`
    if (!SHAPE[kind].takes(value)) return `::paper 的「${key}」要是 ${SHAPE[kind].says}`
  }
  const { what, title, who, when, arxiv, link, says } = paper
  return { title, ...(what === undefined ? {} : { what }), ...(who === undefined ? {} : { who }), ...(when === undefined ? {} : { when }), ...(arxiv === undefined ? {} : { arxiv }), ...(link === undefined ? {} : { link }), ...(says === undefined ? {} : { says }) }
}

const decode = (html: string): string =>
  html.replace(/<[^>]+>/g, '').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&#39;', "'").replaceAll('&amp;', '&')

// A link to another site opens beside the workbench, never in its place.
const html = (markdown: string): string =>
  (marked.parse(markdown, { async: false }) as string).replace(/<a href="(https?:\/\/[^"]*)"/g, '<a href="$1" target="_blank" rel="noopener noreferrer"')

const PAPER_LINE = /^\s{0,3}::paper\b/
const HEAD = /^\s{0,3}---\s*$/
const FENCE = /^\s{0,3}(`{3,})(.*)$/

type Line = string | { lab: string; at: number } | { paper: string; at: number }

/**
 * The lines of a lesson, in parts. A ```lab block and a `::paper` line are taken out whole,
 * wherever they stand at the top level — never inside an example, which is a fence closed by
 * as many backticks as it was opened with.
 */
function split(source: string): { head: Record<string, string>; lines: Line[] } {
  const lines = source.split('\n')
  const head: Record<string, string> = {}
  let begin = 0
  if (lines[0] !== undefined && HEAD.test(lines[0])) {
    const end = lines.findIndex((line, k) => k > 0 && HEAD.test(line))
    if (end > 0) {
      for (const line of lines.slice(1, end)) {
        const cut = line.indexOf(':')
        if (cut > 0) head[line.slice(0, cut).trim()] = line.slice(cut + 1).trim()
      }
      begin = end + 1
    }
  }
  const out: Line[] = []
  for (let k = begin; k < lines.length; ) {
    const line = lines[k] ?? ''
    const fence = FENCE.exec(line)
    if (fence) {
      const closer = new RegExp(`^\\s{0,3}\`{${(fence[1] ?? '').length},}\\s*$`)
      let end = k + 1
      while (end < lines.length && !closer.test(lines[end] ?? '')) end += 1
      if ((fence[2] ?? '').trim() === 'lab') out.push({ lab: lines.slice(k + 1, end).join('\n'), at: k + 1 })
      else out.push(...lines.slice(k, end + 1).map((kept) => kept ?? ''))
      k = end + 1
      continue
    }
    if (PAPER_LINE.test(line)) out.push({ paper: line, at: k + 1 })
    else out.push(line)
    k += 1
  }
  return { head, lines: out }
}

/** A lesson's file, read: its text as HTML, its papers, its experiment — and what would not read, said where. */
export function readLesson(number: number, source: string): LessonText {
  const { head, lines } = split(source)
  const problems: string[] = []
  if (Object.keys(head).length === 0) problems.push('文件开头没有写在两条 `---` 之间的交代：至少要有 outcome（本讲成果）和 time（时长）')
  for (const key of Object.keys(head)) {
    if (key !== 'outcome' && key !== 'time') problems.push(`文件开头的交代里没有「${key}」这一项`)
  }
  if (head.outcome === undefined) problems.push('文件开头没有写 outcome：这一讲的学生带走什么')
  const parts: Part[] = []
  let markdown = ''
  const flush = (): void => {
    if (markdown.trim() !== '') parts.push({ kind: 'text', html: html(markdown) })
    markdown = ''
  }
  for (const line of lines) {
    if (typeof line === 'string') {
      markdown += `${line}\n`
      continue
    }
    flush()
    if ('lab' in line) {
      const lab = readLab(line.lab)
      parts.push(typeof lab === 'string' ? { kind: 'problem', text: `第 ${line.at} 行的实验块读不出来：${lab}` } : { kind: 'lab', lab, at: line.at })
    } else {
      const paper = readPaper(line.paper)
      parts.push(typeof paper === 'string' ? { kind: 'problem', text: `第 ${line.at} 行的论文卡读不出来：${paper}` } : { kind: 'paper', paper })
    }
  }
  flush()
  const contents = parts.flatMap((part) => (part.kind === 'text' ? [...part.html.matchAll(/<h2>(.*?)<\/h2>/g)].map(([, inner]) => decode(inner ?? '')) : []))
  return { number, outcome: head.outcome ?? '', time: head.time ?? '', parts, contents, problems }
}

/** Markdown in a line or two, as HTML without a paragraph around it. */
export const inline = (markdown: string): string => marked.parseInline(markdown) as string
