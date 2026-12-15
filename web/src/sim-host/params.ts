/**
 * The parameters a person can set without first reading the files they are written in.
 *
 * They are found in the scene's model (MJCF) and in the bundle's manifest, each with the place
 * its value has in the text as it stands. A change made in the form is written back there and
 * nowhere else, so that everything around it in the file — comments, layout, the order of
 * things — stays as it was, and the change shows in the file's own box.
 *
 * Only what is written is offered. A value an element takes from a default is changed where the
 * default is written, under the default's name. A number that stands in a file but is not what
 * runs — the threshold of a termination traced into a graph, noted beside it at export — is shown
 * and marked as such, not offered to change.
 */

import { HEADING_AXES, POSE_AXES, TWIST_AXES } from '../shared/axes'

/** Where a value is written in a file: from `start` up to, not including, `end`. */
export interface Span {
  start: number
  end: number
}

export interface Parameter {
  /** Names it in the table, and stays the same for as long as the file has it. */
  id: string
  /** Said in the table: `关节「hinge」的活动范围`. */
  label: string
  /** How the values are written, where it is not plain: `下限 上限`, `x y z`. Said under the box. */
  hint?: string
  /** A line more, where one helps. Said on hovering the row. */
  note?: string
  /** The values as written, one token each. */
  tokens: string[]
  /** Where each token is written, in order. */
  spans: Span[]
  /** Where there are any: `弧度`, `米`. */
  unit?: string
  /** What the table groups it under. */
  group: string
  /** Shown but not to be changed here, and why: what runs is written elsewhere. */
  locked?: string
}

/** What a file offers to change, and what it says of what it left out. */
export interface Parameters {
  parameters: Parameter[]
  /** Lines said once under the table: what was left out, and what is shown but cannot be changed. */
  notes?: string[]
}

const NUMBER = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/

/** Whether every whitespace-separated token of a value is a number. */
const numeric = (value: string): boolean => value.trim().split(/\s+/).every((token) => NUMBER.test(token))

// ── the model file ────────────────────────────────────────────────────────────────────────

interface XmlAttr {
  value: string
  /** Where the value begins: after its opening quote. */
  at: number
}

interface XmlElement {
  tag: string
  attrs: Record<string, XmlAttr>
  children: XmlElement[]
  parent: XmlElement | null
}

/**
 * The elements of a model file, each with where the values of its attributes are written.
 * As much of XML as MJCF uses: comments, quoted attributes, empty elements. What does not close
 * is passed over, so that a file half-edited still shows the parameters that are whole.
 */
function scanXml(text: string): XmlElement {
  const root: XmlElement = { tag: '', attrs: {}, children: [], parent: null }
  let current = root
  let at = 0
  while (at < text.length) {
    const open = text.indexOf('<', at)
    if (open < 0) break
    if (text.startsWith('<!--', open)) {
      const end = text.indexOf('-->', open + 4)
      at = end < 0 ? text.length : end + 3
      continue
    }
    // A tag ends at the first `>` outside quotes.
    let quote = ''
    let close = -1
    for (let i = open + 1; i < text.length; i++) {
      const c = text[i]
      if (quote) {
        if (c === quote) quote = ''
      } else if (c === '"' || c === "'") quote = c
      else if (c === '>') {
        close = i
        break
      }
    }
    if (close < 0) break
    at = close + 1
    const inner = text.slice(open + 1, close)
    if (inner.startsWith('/')) {
      // Closes the nearest open element of that name; one that matches nothing is passed over.
      const tag = inner.slice(1).trim()
      for (let node = current; node.parent; node = node.parent) {
        if (node.tag === tag) {
          current = node.parent
          break
        }
      }
      continue
    }
    if (inner.startsWith('!') || inner.startsWith('?')) continue
    const name = /^\s*([^\s/>]+)/.exec(inner)?.[1]
    if (!name) continue
    const element: XmlElement = { tag: name, attrs: {}, children: [], parent: current }
    const attributes = /([^\s=/>]+)\s*=\s*(["'])(.*?)\2/g
    attributes.lastIndex = inner.indexOf(name) + name.length
    for (let match = attributes.exec(inner); match; match = attributes.exec(inner)) {
      const mark = match[2] ?? '"'
      element.attrs[match[1] ?? ''] = { value: match[3] ?? '', at: open + 1 + match.index + match[0].indexOf(mark) + 1 }
    }
    current.children.push(element)
    // An empty element `<joint ... />` is a leaf: what follows is its parent's.
    if (!inner.trimEnd().endsWith('/')) current = element
  }
  return root
}

/** The element and everything under it, in document order. */
function descend(element: XmlElement): XmlElement[] {
  return [element, ...element.children.flatMap(descend)]
}

const within = (element: XmlElement, tag: string): boolean => {
  for (let node = element.parent; node; node = node.parent) if (node.tag === tag) return true
  return false
}

/** [attribute, what it is] of a joint, and of an actuator. */
const JOINT: readonly [string, string][] = [
  ['range', '活动范围'],
  ['damping', '阻尼'],
  ['armature', '转子惯量'],
  ['frictionloss', '摩擦'],
  ['stiffness', '弹簧刚度'],
  ['actuatorfrcrange', '能受的力范围'],
]
const ACTUATOR: readonly [string, string][] = [
  ['ctrlrange', '控制范围'],
  ['forcerange', '力范围'],
  ['kp', '位置增益 kp'],
  ['kv', '速度增益 kv'],
  ['gear', '传动比'],
]
const ACTUATOR_TAGS = new Set(['motor', 'position', 'general', 'velocity', 'intvelocity', 'damper', 'adhesion', 'muscle'])

/** The parameters written in a scene's model file. */
export function modelParameters(text: string): Parameter[] {
  const root = scanXml(text)
  const model = root.children[0] ?? root
  const all = descend(model)
  // MuJoCo's own default is degrees; every model here says what it uses.
  const angle = model.children.find((child) => child.tag === 'compiler')?.attrs.angle?.value ?? 'degree'
  const angleUnit = angle === 'radian' ? '弧度' : '度'
  /** The unit a number along a joint is in: metres along a slide, an angle about a hinge. */
  const along = (jointType: string | undefined): string => (jointType === 'slide' ? '米' : angleUnit)
  const joints = new Map<string, string>()
  for (const joint of all) {
    if (joint.tag === 'joint' && !within(joint, 'default') && joint.attrs.name) joints.set(joint.attrs.name.value, joint.attrs.type?.value ?? 'hinge')
  }
  /** The unit of what an actuator is told, or of what it may exert. */
  const actuatorUnit = (actuator: XmlElement, what: string): string | undefined => {
    const jointType = joints.get(actuator.attrs.joint?.value ?? '')
    if (!jointType) return undefined
    // A position actuator is told where to go; the others are told, and may exert, a force.
    if (actuator.tag === 'position' && what === '控制范围') return along(jointType)
    return jointType === 'slide' ? '牛' : '牛·米'
  }

  const parameters: Parameter[] = []
  const add = (id: string, label: string, attr: XmlAttr | undefined, group: string, said: { unit?: string; hint?: string; note?: string } = {}): void => {
    if (!attr || !numeric(attr.value)) return
    const tokens: string[] = []
    const spans: Span[] = []
    for (const match of attr.value.matchAll(/\S+/g)) {
      tokens.push(match[0])
      spans.push({ start: attr.at + (match.index ?? 0), end: attr.at + (match.index ?? 0) + match[0].length })
    }
    parameters.push({ id, label, tokens, spans, group, ...said })
  }
  const specs = (element: XmlElement, tag: string, named: string, group: string): void => {
    const list = tag === 'joint' ? JOINT : ACTUATOR
    for (const [attr, what] of list) {
      const unit = tag === 'joint' ? (attr === 'range' ? along(element.attrs.type?.value) : attr === 'actuatorfrcrange' ? actuatorUnit(element, what) : undefined) : actuatorUnit(element, what)
      add(`${tag}[${named}].${attr}`, `${tag === 'joint' ? '关节' : '执行器'}「${named}」的${what}`, element.attrs[attr], group, {
        ...(unit ? { unit } : {}),
        ...(attr.endsWith('range') ? { hint: '下限 上限' } : {}),
      })
    }
  }

  for (const element of all) {
    if (within(element, 'default')) continue
    if (element.tag === 'option') {
      add('option.timestep', '物理步长', element.attrs.timestep, '物理与时间', { unit: '秒', note: '每推进一步物理用多少秒。一个控制拍里有「控制周期 ÷ 物理步长」步。' })
      add('option.gravity', '重力加速度', element.attrs.gravity, '物理与时间', { unit: '米 / 秒²', hint: 'x y z 三个方向' })
      continue
    }
    if (element.tag === 'joint' && element.attrs.name) {
      specs(element, 'joint', element.attrs.name.value, '关节')
      continue
    }
    if (ACTUATOR_TAGS.has(element.tag) && within(element, 'actuator') && element.attrs.name) {
      specs(element, element.tag, element.attrs.name.value, '执行器')
      continue
    }
    // Where a thing stands: a body set straight on the world, and what a named part weighs.
    if (element.tag === 'body' && element.parent?.tag === 'worldbody' && element.attrs.name) {
      add(`body[${element.attrs.name.value}].pos`, `「${element.attrs.name.value}」的位置`, element.attrs.pos, '物体与位置', { unit: '米', hint: 'x y z' })
    }
    if (element.tag === 'geom' && element.attrs.name && element.attrs.mass) {
      add(`geom[${element.attrs.name.value}].mass`, `几何体「${element.attrs.name.value}」的质量`, element.attrs.mass, '物体与位置', { unit: '千克' })
    }
  }

  // The defaults: numbers every element of a class takes unless it writes its own. A class is
  // named by its own `class`; one nested without a name belongs to the nearest named one above.
  for (const element of all) {
    if (element.tag !== 'default') continue
    let named = '根'
    for (let node: XmlElement | null = element; node && node.tag === 'default'; node = node.parent) {
      const own = node.attrs.class?.value
      if (own) {
        named = own
        break
      }
    }
    for (const child of element.children) {
      const kind = child.tag === 'joint' ? '关节' : ACTUATOR_TAGS.has(child.tag) ? '执行器' : undefined
      if (!kind) continue
      for (const [attr, what] of child.tag === 'joint' ? JOINT : ACTUATOR) {
        const unit = child.tag === 'joint' ? (attr === 'range' ? angleUnit : undefined) : actuatorUnit(child, what)
        add(`default[${named}].${child.tag}.${attr}`, `默认值「${named}」：${kind}的${what}`, child.attrs[attr], '默认值', {
          ...(unit ? { unit } : {}),
          note: `凡是没有单独写这一项的${kind}都用它`,
          ...(attr.endsWith('range') ? { hint: '下限 上限' } : {}),
        })
      }
    }
  }
  return parameters
}

// ── the manifest ──────────────────────────────────────────────────────────────────────────

interface JsonScene {
  path: string
  value: Record<string, unknown>
}

type RecordOf = Record<string, unknown>

const record = (value: unknown): RecordOf => (value && typeof value === 'object' && !Array.isArray(value) ? (value as RecordOf) : {})

/** The scene's entry in a manifest document, and where it is in the text. */
function sceneOf(document: unknown, projectId: string, sceneId: string): JsonScene | null {
  const projects = record(document).projects
  if (!Array.isArray(projects)) return null
  for (const [p, project] of projects.entries()) {
    if (record(project).id !== projectId) continue
    const scenes = record(project).scenes
    if (!Array.isArray(scenes)) return null
    for (const [s, scene] of scenes.entries()) {
      if (record(scene).id === sceneId) return { path: `projects.${p}.scenes.${s}`, value: record(scene) }
    }
  }
  return null
}

/**
 * Where every number of a JSON text is written, by the path to it: object keys and array
 * indices joined with dots (`projects.0.scenes.1.mdps.0.control_dt`). A text that is not JSON
 * is refused, as it would be by anything else that reads it.
 */
function jsonSpans(text: string): Map<string, Span> {
  const spans = new Map<string, Span>()
  let at = 0
  const space = (): void => {
    while (at < text.length && ' \t\r\n'.includes(text[at] ?? '')) at++
  }
  // Declared, not assigned: only then does the checker know that a call never returns.
  function fail(): never {
    throw new Error(`不是 JSON（第 ${at + 1} 个字符处）`)
  }
  const string = (): string => {
    // The opening quote is where we stand; escapes are passed over, not decoded.
    at++
    let value = ''
    for (;;) {
      const c = text[at]
      if (c === undefined) fail()
      at++
      if (c === '"') return value
      if (c === '\\') {
        const escaped = text[at]
        at++
        if (escaped === 'u') {
          at += 4
          continue
        }
        value += escaped ?? ''
        continue
      }
      value += c
    }
  }
  const word = (expected: string): void => {
    if (!text.startsWith(expected, at)) fail()
    at += expected.length
  }
  const value = (path: string): void => {
    space()
    const c = text[at]
    if (c === '{') {
      at++
      space()
      if (text[at] === '}') {
        at++
        return
      }
      for (;;) {
        space()
        if (text[at] !== '"') fail()
        const key = string()
        space()
        if (text[at] !== ':') fail()
        at++
        value(path ? `${path}.${key}` : key)
        space()
        if (text[at] === ',') {
          at++
          continue
        }
        if (text[at] === '}') {
          at++
          return
        }
        fail()
      }
    }
    if (c === '[') {
      at++
      space()
      if (text[at] === ']') {
        at++
        return
      }
      for (let index = 0; ; index++) {
        value(`${path}.${index}`)
        space()
        if (text[at] === ',') {
          at++
          continue
        }
        if (text[at] === ']') {
          at++
          return
        }
        fail()
      }
    }
    if (c === '"') {
      string()
      return
    }
    if (c === 't') return word('true')
    if (c === 'f') return word('false')
    if (c === 'n') return word('null')
    const number = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(text.slice(at, at + 40))
    if (!number) fail()
    spans.set(path, { start: at, end: at + number[0].length })
    at += number[0].length
  }
  value('')
  return spans
}

/** What a few keys of a parameter are, in words; anything else keeps its name. */
const PARAM_WORDS: Record<string, string> = {
  limit: '阈值',
  min: '下限',
  max: '上限',
  limit_angle: '倾倒的角度阈值',
  radius: '判定的半径',
  release_above: '松开时夹爪的开度要高于',
  position_range: '位置的随机范围',
  velocity_range: '速度的随机范围',
  ranges: '随机范围',
  bias_range: '偏置的随机范围',
}
/** What a reset's own keys name, in words; anything else keeps its name. */
const EVENT_WORDS: Record<string, string> = {
  pos: '位置',
  xy: '位置的随机范围',
  yaw_deg: '朝向的随机范围',
  position: '位置',
  velocity: '速度',
}
/** Whether an action's answer ends in where a joint is told to go. */
const toPosition = (type: unknown): boolean => ['joint_position', 'joint_position_reference', 'joint_position_command'].includes(String(type))
const PARAM_UNITS: Record<string, string> = {
  limit: '弧度',
  limit_angle: '弧度',
  radius: '米',
  yaw_deg: '度',
}

/** The parameters written in a scene's part of the bundle's manifest. */
export function manifestParameters(
  text: string,
  projectId: string,
  sceneId: string,
  /** What the Lab calls each termination, where it says: `{ fallen: '杆子倾倒' }`. */
  terminationLabels: Record<string, string> = {},
): Parameters {
  let document: unknown
  let spans: Map<string, Span>
  try {
    document = JSON.parse(text)
    spans = jsonSpans(text)
  } catch {
    return { parameters: [] }
  }
  const scene = sceneOf(document, projectId, sceneId)
  if (!scene) return { parameters: [] }
  const parameters: Parameter[] = []
  const notes: string[] = []
  /** Each line said once, whatever number of things found it. */
  const note = (line: string): void => {
    if (!notes.includes(line)) notes.push(line)
  }
  /** A number, or a list of numbers, written at `path` under the scene. */
  const put = (path: string, value: unknown, label: string, group: string, said: { unit?: string; hint?: string; note?: string; locked?: string } = {}): void => {
    const list = Array.isArray(value) ? value : [value]
    if (list.length === 0 || !list.every((own) => typeof own === 'number')) return
    const found = list.map((_, index) => spans.get(Array.isArray(value) ? `${scene.path}.${path}.${index}` : `${scene.path}.${path}`))
    if (found.some((own) => !own)) return
    const written = found.filter((own): own is Span => own !== undefined)
    parameters.push({
      id: `manifest:${path}`,
      label,
      tokens: written.map((own) => text.slice(own.start, own.end)),
      spans: written,
      group,
      ...said,
    })
  }
  const pair = { hint: '下限 上限' }
  /** The width of each of a term's random draws; a draw of width zero is counted, not listed. */
  const draws = (path: string, ranges: unknown, label: (axis: number) => string, group: string): void => {
    if (!Array.isArray(ranges)) return
    ranges.forEach((range, axis) => {
      if (Array.isArray(range) && range.length === 2 && range.every((own) => typeof own === 'number') && range[0] === range[1]) zero += 1
      else put(`${path}.${axis}`, range, label(axis), group, pair)
    })
  }

  const value = scene.value
  /** How many random draws of width zero were left out of the table. */
  let zero = 0
  const period = value.control_dt
  if (typeof period === 'number' && period > 0) {
    put('control_dt', period, '控制周期', '时间', {
      unit: '秒',
      note: `每一拍 ${period} 秒，每秒 ${Math.round(1 / period)} 拍。RoboSim.json 里策略的约定写着每秒多少拍，改了这里也要改那里。`,
    })
  }
  const mdps = Array.isArray(value.mdps) ? value.mdps : []
  mdps.forEach((entry, m) => {
    const mdp = record(entry)
    const scope = mdps.length > 1 && typeof mdp.id === 'string' ? `（${mdp.id}）` : ''
    const where = `mdps.${m}`
    for (const [group, own] of Object.entries(record(mdp.commands))) {
      const command = record(own)
      const path = `${where}.commands.${group}`
      const inputs = record(command.ui).inputs
      if (Array.isArray(inputs)) {
        inputs.forEach((entry, i) => {
          const input = record(entry)
          if (input.type !== 'slider') return
          const what = `指令「${String(input.label ?? input.name ?? `第 ${i + 1} 项`)}」`
          put(`${path}.ui.inputs.${i}.min`, input.min, `${what}的下限${scope}`, '指令', { note: '滑块拨不到这个范围之外' })
          put(`${path}.ui.inputs.${i}.max`, input.max, `${what}的上限${scope}`, '指令', { note: '滑块拨不到这个范围之外' })
          put(`${path}.ui.inputs.${i}.default`, input.default, `${what}的默认值${scope}`, '指令', { note: '松手、每一回合开始时都回到它' })
          put(`${path}.ui.inputs.${i}.step`, input.step, `${what}的步长${scope}`, '指令')
        })
      }
      // The arm's own command: where the hand is asked to go, and how fast it travels.
      if (command.name === 'RoboSim_ik') {
        put(`${path}.speed`, command.speed, `指令「${group}」：手移动的速度${scope}`, '指令', { unit: '米 / 秒' })
        put(`${path}.home`, command.home, `指令「${group}」：每一回合开始时手的位置${scope}`, '指令', { hint: 'x y z（米） 俯仰（度）' })
      }
      if (Array.isArray(command.resampling_time_range)) {
        put(`${path}.resampling_time_range`, command.resampling_time_range, `指令「${group}」隔多久重新抽一次${scope}`, '指令', { unit: '秒', hint: '下限 上限' })
      }
      const axes = command.command_field === 'vel_command_b' ? [...TWIST_AXES, ...HEADING_AXES] : []
      draws(`${path}.rand_ranges`, command.rand_ranges, (axis) => `指令「${group}」每一回合随机抽样的范围：${axes[axis] ?? `第 ${axis + 1} 个分量`}${scope}`, '指令')
    }
    for (const [name, own] of Object.entries(record(mdp.actions))) {
      const action = record(own)
      const what = `动作项「${name}」`
      const path = `${where}.actions.${name}`
      const scaleNote = toPosition(action.type) ? '策略的回答乘上它，加到默认位置和偏移上，才是关节目标' : '策略的回答乘上它，才是执行器要给的'
      if (action.scale && typeof action.scale === 'object' && !Array.isArray(action.scale)) {
        for (const [joint, width] of Object.entries(record(action.scale))) {
          put(`${path}.scale.${joint}`, width, `${what}对关节「${joint.slice(joint.lastIndexOf('/') + 1)}」的缩放${scope}`, '动作', { note: scaleNote })
        }
      } else {
        put(`${path}.scale`, action.scale, `${what}的缩放${scope}`, '动作', { note: scaleNote })
      }
      put(`${path}.offset`, action.offset, `${what}的偏移${scope}`, '动作', { note: '加上它' })
    }
    for (const [name, own] of Object.entries(record(mdp.terminations))) {
      const term = record(own)
      const label = `终止条件「${terminationLabels[name] ?? name}」`
      const path = `${where}.terminations.${name}`
      put(`${path}.episode_length_s`, term.episode_length_s, `回合长度${scope}`, '终止条件', { unit: '秒', note: '时间到，这一回合就结束，记作「时间到」' })
      const lanes: [string, RecordOf, string, string | undefined][] = [[label, record(term.params), path, undefined]]
      if (Array.isArray(term.lanes)) {
        // A bundle built from a task fuses its terminations into one graph, and lists each. The
        // verdicts come out of the graph; the numbers under `params` are what was noted at export.
        const graph = typeof term.fused === 'string' ? term.fused : '追踪出来的算子'
        note(
          `终止条件「${term.lanes.map((lane) => String(record(lane).name ?? name)).join('」「')}」的判定在追踪出来的算子里（${graph}），阈值和「时间到」的拍数都在算子里；表里标「不起作用」的数是导出时记下的，改了算子不变。`,
        )
        term.lanes.forEach((lane, index) => {
          const fused = record(lane)
          lanes.push([
            `终止条件「${String(fused.name ?? name)}」`,
            record(fused.params),
            `${path}.lanes.${index}`,
            `判定在算子里（${graph}），这个数只是导出时记下的：改了不起作用`,
          ])
        })
      }
      for (const [said, params, at, locked] of lanes) {
        for (const [key, value] of Object.entries(params)) {
          put(`${at}.params.${key}`, value, `${said}：${PARAM_WORDS[key] ?? key}${scope}`, '终止条件', {
            unit: PARAM_UNITS[key],
            ...(Array.isArray(value) ? pair : {}),
            ...(locked ? { locked } : {}),
          })
        }
      }
    }
    if (Array.isArray(mdp.events)) {
      mdp.events.forEach((entry, e) => {
        const event = record(entry)
        const name = String(event.name ?? `第 ${e + 1} 个`)
        const what = `事件「${name}」`
        const path = `${where}.events.${e}`
        const axes = event.name === 'reset_base' ? POSE_AXES : []
        // An event with a graph draws its random numbers from `rand_ranges`; a native one that is
        // not a plugin of this Lab's own is handled otherwise by the engine, and reads no `params`.
        const elsewhere =
          typeof event.onnx === 'string'
            ? `这个事件按算子运行（${event.onnx}），随机数从上面「随机抽样的范围」里抽；这个数是导出时记下的，改了不起作用`
            : event.native === true
              ? `这个事件没有算子，运行时引擎另行处理；这个数是导出时记下的，改了不起作用${typeof event.reason === 'string' ? `（${event.reason}）` : ''}`
              : undefined
        if (elsewhere) note('带算子的事件只读「随机抽样的范围」；它们的其余参数是导出时记下的，表里标「不起作用」。')
        draws(`${path}.rand_ranges`, event.rand_ranges, (axis) => `${what}随机抽样的范围：${axes[axis] ?? `第 ${axis + 1} 个分量`}`, '每一回合开始时')
        /** What a reset writes into the scene, in words: `velocity.shoulder_lift` → `关节「shoulder_lift」的速度`. */
        const said = (keys: string[]): string => {
          if (event.name === 'RoboSim_reset_joints') {
            const [what = '', joint = '', more] = keys
            return `关节「${joint}」的${what === 'velocity' ? '速度' : '位置'}${more ? '的大小' : ''}`
          }
          if (event.name === 'RoboSim_reset_free') {
            // `cube.xy.1` → 「cube」位置的随机范围：左右
            const [body = '', setting = '', more] = keys
            const word = setting === 'pos' ? '位置' : EVENT_WORDS[setting] ?? `「${setting}」`
            return `「${body}」的${word}${more === undefined ? '' : `：${['前后', '左右'][Number(more)] ?? `第 ${Number(more) + 1} 个`}`}`
          }
          return keys
            .map((key, index) => (keys[index - 1] === 'xy' ? ['前后', '左右'][Number(key)] : undefined) ?? EVENT_WORDS[key] ?? PARAM_WORDS[key] ?? `「${key}」`)
            .join(' ')
        }
        const walk = (own: unknown, keys: string[]): void => {
          if (own && typeof own === 'object' && !Array.isArray(own)) {
            for (const [key, nested] of Object.entries(record(own))) walk(nested, [...keys, key])
          } else {
            const unit = keys.some((key) => key.endsWith('_deg')) ? '度' : undefined
            put(`${path}.params.${keys.join('.')}`, own, `${what}：${said(keys)}${scope}`, '每一回合开始时', {
              ...(unit ? { unit } : {}),
              ...(Array.isArray(own) ? pair : {}),
              ...(elsewhere ? { locked: elsewhere } : {}),
            })
          }
        }
        walk(record(event.params), [])
      })
    }
  })
  // What a policy is promised about its joints: where its actions start from, and by how much
  // each joint's reading is off. Read by the engine at every step, one number per joint it drives,
  // by an action that ends in where a joint is told to go; a scene without one never reads them.
  const placed = mdps.some((entry) =>
    Object.values(record(record(entry).actions)).some((own) => toPosition(record(own).type)),
  )
  if (Array.isArray(value.policies)) {
    value.policies.forEach((entry, p) => {
      const policy = record(entry)
      const named = String(policy.id ?? `第 ${p + 1} 个`)
      const joints = Array.isArray(policy.policy_joint_names) ? policy.policy_joint_names.map(String) : []
      const each = (key: string, word: string, note: string, locked?: string): void => {
        if (!Array.isArray(policy[key])) return
        policy[key].forEach((own, j) => {
          const joint = String(joints[j] ?? `第 ${j + 1} 个`).slice(String(joints[j] ?? '').lastIndexOf('/') + 1)
          put(`policies.${p}.${key}.${j}`, own, `策略「${named}」：关节「${joint}」的${word}`, '策略的约定', { note, ...(locked ? { locked } : {}) })
        })
      }
      const unused = placed ? undefined : '这个场景没有位置类的动作项，引擎不读它：改了不起作用'
      each('default_joint_pos', '默认位置', '位置类动作项的目标从这里起算：目标 = 默认位置 + 偏移 + 缩放 × 策略的回答', unused)
      each('encoder_bias', '编码器偏置', '关节目标再减去它：策略是按带着这点偏差的读数练出来的', unused)
    })
  }
  if (zero > 0) note(`另有 ${zero} 个随机抽样的范围是 0…0（等于不随机），没有列出；要让它们随机，在下面的文件里把那一对数改开。`)
  return notes.length > 0 ? { parameters, notes } : { parameters }
}

// ── writing back ──────────────────────────────────────────────────────────────────────────

/** The numbers a person typed, as tokens; null where there are not as many as there were, or where one is not a number. */
export function parseValues(typed: string, count: number): string[] | null {
  const tokens = typed.trim().split(/[\s,，]+/).filter(Boolean)
  if (tokens.length !== count) return null
  const values: string[] = []
  for (const token of tokens) {
    if (!NUMBER.test(token)) return null
    values.push(token)
  }
  return values
}

/**
 * A parameter's tokens replaced in a text. Written as the person wrote them — `2.5`, not
 * `2.5000` — so that the file shows what was typed.
 */
export function replaceSpans(text: string, spans: readonly Span[], tokens: readonly string[]): string {
  let out = text
  // From the end, so that a change of length does not move what is still to be replaced.
  for (let i = spans.length - 1; i >= 0; i--) {
    const span = spans[i]
    const token = tokens[i]
    if (!span || token === undefined) continue
    out = out.slice(0, span.start) + token + out.slice(span.end)
  }
  return out
}
