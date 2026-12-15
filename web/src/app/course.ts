/**
 * The course the lab serves — 《RoboOH 具身智能实战》, 15 lessons in 8 modules — and the tree the
 * workbench's sidebar grows into: by lesson, by paradigm, by body, by model, by scene.
 *
 * The lessons are the course's own outline. Which scene sits under which lesson and which
 * paradigm is each scene's own metadata (`classification`, from its bundle), so that a scene
 * added later finds its place without the page changing. What the lab has built for a lesson
 * is said here, as it stands.
 */

import type { SceneMeta } from '../shared/scene'
import type { BuildMeta } from './catalog'

/** A scene the page can open: its metadata, and the build that carries it. */
export interface SceneRef {
  build: BuildMeta
  scene: SceneMeta
}

/** The ways of getting a robot to act, as the course names them. */
export type Paradigm = 'rule' | 'rl' | 'il' | 'vla' | 'wam' | 'agent' | 'rua'

export const PARADIGMS: { id: Paradigm; name: string; about: string }[] = [
  { id: 'rule', name: '规则控制', about: '人把做法写成规则：平衡控制器、逆运动学、演示脚本。' },
  { id: 'rl', name: '强化学习', about: '给一个奖励，让策略在试错里自己学会：PPO 训练步态与动作。' },
  { id: 'il', name: '模仿学习', about: '人做示范，策略照着学：行为克隆，ACT 是基线。' },
  { id: 'vla', name: 'VLA', about: '视觉—语言—动作模型：看得懂指令，直接给出动作。' },
  { id: 'wam', name: 'WAM', about: '世界动作模型：先想象接下来会怎样，再决定怎么动。' },
  { id: 'agent', name: 'Agent 编排', about: '把策略封装成技能，由 Agent 规划、调用、验收。' },
  { id: 'rua', name: 'RUA', about: '大模型直接操作机器人：一步一个工具调用，看反馈再走下一步。' },
]

export const paradigmName = (id: string): string => PARADIGMS.find((paradigm) => paradigm.id === id)?.name ?? id

export type Bench = '仿真台' | '采集台' | '训练台' | '评测台' | '部署台'

/** How far the lab has got with a lesson. */
export type Standing = 'done' | 'partly' | 'not_begun'

/** How far the lab has got with a lesson, as a sentence. */
export const STANDING: Record<Standing, string> = { done: '已经能做。', partly: '能做一部分。', not_begun: '还没开始。' }

export interface Lesson {
  number: number
  title: string
  /** What the lab has to let a student do in this lesson (design §10). */
  inLab: string
  benches: Bench[]
  standing: Standing
  /** What is missing, where something is. */
  missing: string
}

export interface Module {
  name: string
  lessons: Lesson[]
}

export const COURSE_TITLE = 'RoboOH 具身智能实战'

export const MODULES: Module[] = [
  {
    name: '模块一 导论',
    lessons: [
      {
        number: 1,
        title: '全景：一条语言指令怎么变成一次动作',
        inLab: '仿真台选「叠衣服」，输入一句指令，看到动作序列与「任务完成」；环境检查单',
        benches: ['仿真台'],
        standing: 'partly',
        missing: '环境检查单',
      },
    ],
  },
  {
    name: '模块二 ROS 2',
    lessons: [
      {
        number: 2,
        title: 'ROS 2（上）：数据怎么读',
        inLab: '网页终端跑 ros2 命令；在工作区写节点，订阅图像与关节状态',
        benches: ['仿真台'],
        standing: 'not_begun',
        missing: '网页终端与 ROS 2 话题桥',
      },
      {
        number: 3,
        title: 'ROS 2（下）：指令怎么发',
        inLab: '向仿真机器人发关节指令，画面里看动作；给出动作契约表',
        benches: ['仿真台'],
        standing: 'partly',
        missing: 'ROS 2 话题桥与动作契约表；键盘与逆运动学发指令已有',
      },
    ],
  },
  {
    name: '模块三 数据与策略闭环',
    lessons: [
      {
        number: 4,
        title: '数据：采一组你自己的演示',
        inLab: '采集台遥操作录 30 条带指令的演示，逐帧回看；数据集解读卡',
        benches: ['采集台'],
        standing: 'not_begun',
        missing: '采集台',
      },
      {
        number: 5,
        title: '策略：训练、评估、归因',
        inLab: '训练台用 ACT 训练；评测台跑不少于 20 局；失败归因四分类',
        benches: ['训练台', '评测台'],
        standing: 'not_begun',
        missing: '两个台的页面与评测；作业系统已有',
      },
    ],
  },
  {
    name: '模块四 VLA',
    lessons: [
      {
        number: 6,
        title: 'VLA：看得懂指令的动作策略',
        inLab: '微调 SmolVLA',
        benches: ['训练台'],
        standing: 'not_begun',
        missing: '训练台的页面',
      },
      {
        number: 7,
        title: '泛化与融合：换指令、换物体、换位置',
        inLab: '同一检查点换指令；建测试集、补数据、重训',
        benches: ['评测台', '采集台', '训练台'],
        standing: 'not_begun',
        missing: '测试集与三个台之间的回路',
      },
    ],
  },
  {
    name: '模块五 世界动作模型',
    lessons: [
      {
        number: 8,
        title: 'WAM：先预测，再动作',
        inLab: '世界动作模型的想象与打分',
        benches: ['训练台'],
        standing: 'not_begun',
        missing: '全部',
      },
      {
        number: 9,
        title: '用 WAM 指导 VLA',
        inLab: '世界动作模型的想象与打分',
        benches: ['训练台'],
        standing: 'not_begun',
        missing: '全部',
      },
    ],
  },
  {
    name: '模块六 Agent 编排',
    lessons: [
      {
        number: 10,
        title: '技能：把策略封装成能调用的能力',
        inLab: '建技能包并登记',
        benches: ['部署台'],
        standing: 'not_begun',
        missing: '全部',
      },
      {
        number: 11,
        title: 'Agent 编排：规划、执行、验收',
        inLab: 'Agent 编排',
        benches: ['仿真台'],
        standing: 'not_begun',
        missing: '会自己规划并调用工具的 Agent；仿真端的工具调用已有',
      },
    ],
  },
  {
    name: '模块七 RUA',
    lessons: [
      {
        number: 12,
        title: 'RUA：大模型直接操作机器人',
        inLab: 'RUA 回路与授权对照',
        benches: ['仿真台'],
        standing: 'not_begun',
        missing: '大模型驱动的回路；仿真端的工具调用已有',
      },
      {
        number: 13,
        title: 'RUA 实操：三种做法同台对比',
        inLab: '同一任务三条路线对比',
        benches: ['仿真台'],
        standing: 'not_begun',
        missing: '全部',
      },
    ],
  },
  {
    name: '模块八 端侧部署与毕业设计',
    lessons: [
      {
        number: 14,
        title: '端侧部署：把模型装进国产芯片',
        inLab: '部署台：转换、精度对比、延迟预算',
        benches: ['部署台'],
        standing: 'not_begun',
        missing: '全部',
      },
      {
        number: 15,
        title: '毕业设计：收拾桌面',
        inLab: '叠衣服、收杯子、扔垃圾，三件事合成一局',
        benches: ['仿真台'],
        standing: 'partly',
        missing: '收杯子与扔垃圾两个场景；叠衣服已有',
      },
    ],
  },
]

export const LESSONS: Lesson[] = MODULES.flatMap((module) => module.lessons)

/**
 * A thing the lab is meant to hold and does not yet. It is in the tree so that the shape of
 * what is coming can be seen, and said to be not there.
 */
export interface Planned {
  id: string
  name: string
  about: string
  paradigms: Paradigm[]
  body: { id: string; name: string }
  /** Where it stands. */
  standing: string
  /** Where it stands once one of its scenes is in the lab: what is still to come. */
  arrived?: string
}

export const PLANNED: Planned[] = [
  {
    id: 'jumper',
    name: '跳跳 · 行走与跳跃',
    about: '22 自由度螃蟹机器人，用 PPO 训练步态、跳跃、舞蹈与手势。',
    paradigms: ['rl'],
    body: { id: 'jumper', name: '跳跳' },
    standing: 'Lab 还没接入：要有它的场景包，和训练好、导出成 ONNX 的策略。',
    arrived:
      '三足步态已经接进来：在 CPU 上训练、导出、回到浏览器里回放，这条路走得通。跳跃、舞蹈、手势还没接：它们的策略靠任务自定义的观测项，构建工具还追踪不了。',
  },
  {
    id: 'microduck',
    name: 'MicroDuck · 步态',
    about: '双足小黄鸭，用 PPO 学会速度跟踪的步态。',
    paradigms: ['rl'],
    body: { id: 'microduck', name: 'MicroDuck' },
    standing: 'Lab 还没接入：要有它的场景包，和训练好、导出成 ONNX 的策略。',
  },
  {
    id: 'lekiwi',
    name: 'LeKiwi',
    about: 'SO-101 装在三轮全向底盘上，为 Agent 控制移动操作打基础。',
    paradigms: ['agent'],
    body: { id: 'lekiwi', name: 'LeKiwi' },
    standing: '场景还没做。',
  },
  {
    id: 'cups',
    name: '收杯子',
    about: '毕业设计的第二件事。',
    paradigms: ['rua'],
    body: { id: 'so101_dual', name: 'SO-ARM101 双臂' },
    standing: '场景还没做。',
  },
  {
    id: 'trash',
    name: '扔垃圾',
    about: '毕业设计的第三件事。',
    paradigms: ['rua'],
    body: { id: 'so101_dual', name: 'SO-ARM101 双臂' },
    standing: '场景还没做。',
  },
]

// ── the tree ───────────────────────────────────────────────────────────────────────────────

export type TreeIcon = 'course' | 'module' | 'lesson' | 'paradigm' | 'body' | 'model' | 'scene' | 'robot'

export interface Branch {
  kind: 'branch'
  id: string
  label: string
  icon: TreeIcon
  /** Opened when the tree is first shown, until the person closes it. */
  opened?: boolean
  /** A few words beside the label. */
  note?: string
  children: TreeNode[]
}

export interface SceneNode {
  kind: 'scene'
  ref: SceneRef
}

export interface PlannedNode {
  kind: 'planned'
  item: Planned
}

export interface LessonNode {
  kind: 'lesson'
  lesson: Lesson
  children: TreeNode[]
  /** Opened when the tree is first shown, until the person closes it. */
  opened?: boolean
}

export type TreeNode = Branch | SceneNode | PlannedNode | LessonNode

/** What can be picked in the tree: a scene, a lesson, or a thing still to come. */
export type TreeSelection =
  | { kind: 'scene'; ref: SceneRef }
  | { kind: 'lesson'; lesson: Lesson }
  | { kind: 'planned'; item: Planned }

const sceneNodes = (refs: SceneRef[], keep: (ref: SceneRef) => boolean): TreeNode[] =>
  refs.filter(keep).map((ref) => ({ kind: 'scene', ref }))

const ofLesson = (refs: SceneRef[], lesson: Lesson): TreeNode[] =>
  sceneNodes(refs, ({ scene }) => (scene.classification?.lessons ?? []).includes(lesson.number))

const bodiesIn = (refs: SceneRef[]): Set<string> =>
  new Set(refs.flatMap(({ scene }) => (scene.classification?.body ? [scene.classification.body.id] : [])))

/** A thing still to come, told as it stands: once a scene of its own body is in the lab, by
 * what is left rather than by what was missing. */
const asPlanned = (item: Planned, arrived: Set<string>): TreeNode => ({
  kind: 'planned',
  item: item.arrived && arrived.has(item.body.id) ? { ...item, standing: item.arrived } : item,
})

const ofParadigm = (refs: SceneRef[], paradigm: Paradigm): TreeNode[] => [
  ...sceneNodes(refs, ({ scene }) => (scene.classification?.paradigms ?? []).includes(paradigm)),
  ...PLANNED.filter((item) => item.paradigms.includes(paradigm)).map((item) => asPlanned(item, bodiesIn(refs))),
]

/** A branch for every body there is a scene or a plan on, in the order they are first met. */
function byBody(refs: SceneRef[]): TreeNode[] {
  const bodies = new Map<string, string>()
  const under = new Map<string, TreeNode[]>()
  const add = (body: { id: string; name: string }, node: TreeNode) => {
    bodies.set(body.id, bodies.get(body.id) ?? body.name)
    const list = under.get(body.id) ?? []
    list.push(node)
    under.set(body.id, list)
  }
  for (const ref of refs) {
    const body = ref.scene.classification?.body
    if (body) add(body, { kind: 'scene', ref })
  }
  const arrived = bodiesIn(refs)
  for (const item of PLANNED) add(item.body, asPlanned(item, arrived))
  return [...bodies].map(([id, name]): TreeNode => ({ kind: 'branch', id: `body:${id}`, label: name, icon: 'robot', children: under.get(id) ?? [] }))
}

/** Every policy a scene carries, by name, each under the scenes that load it. */
function byModel(refs: SceneRef[]): TreeNode[] {
  const models = new Map<string, { note: string; refs: SceneRef[] }>()
  for (const ref of refs) {
    for (const policy of ref.scene.policies) {
      const entry = models.get(policy.id) ?? { note: policy.role === 'policy' ? '控制' : policy.role === 'manual' ? '遥操作通路' : '不施力', refs: [] }
      entry.refs.push(ref)
      models.set(policy.id, entry)
    }
  }
  return [...models].map(([id, { note, refs: under }]): TreeNode => ({
    kind: 'branch',
    id: `model:${id}`,
    label: under[0]?.scene.policies.find((policy) => policy.id === id)?.name ?? id,
    icon: 'model',
    note,
    children: under.map((ref): TreeNode => ({ kind: 'scene', ref })),
  }))
}

function byScene(refs: SceneRef[]): TreeNode[] {
  const categories = new Map<string, SceneRef[]>()
  for (const ref of refs) categories.set(ref.scene.category, [...(categories.get(ref.scene.category) ?? []), ref])
  return [...categories].map(([category, under]): TreeNode => ({
    kind: 'branch',
    id: `category:${category}`,
    label: category,
    icon: 'scene',
    // Open, so that every scene is one click away when the page is first shown.
    opened: true,
    children: under.map((ref): TreeNode => ({ kind: 'scene', ref })),
  }))
}

/** The whole sidebar: the course, then the same scenes sorted four more ways. */
export function growTree(refs: SceneRef[]): TreeNode[] {
  return [
    {
      kind: 'branch',
      id: 'course',
      label: COURSE_TITLE,
      icon: 'course',
      opened: true,
      note: `${LESSONS.length} 讲 · ${MODULES.length} 个模块`,
      children: MODULES.map((module, k): TreeNode => ({
        kind: 'branch',
        id: `module:${module.name}`,
        label: module.name,
        icon: 'module',
        // The course begins at its first module, and that module at its first lesson.
        opened: k === 0,
        children: module.lessons.map(
          (lesson, n): TreeNode => ({ kind: 'lesson', lesson, children: ofLesson(refs, lesson), opened: k === 0 && n === 0 }),
        ),
      })),
    },
    {
      kind: 'branch',
      id: 'paradigms',
      label: '按开发范式',
      icon: 'paradigm',
      opened: true,
      children: PARADIGMS.map((paradigm): TreeNode => ({
        kind: 'branch',
        id: `paradigm:${paradigm.id}`,
        label: paradigm.name,
        icon: 'paradigm',
        note: paradigm.about,
        children: ofParadigm(refs, paradigm.id),
      })),
    },
    { kind: 'branch', id: 'bodies', label: '按本体', icon: 'robot', opened: true, children: byBody(refs) },
    { kind: 'branch', id: 'models', label: '按模型', icon: 'model', children: byModel(refs) },
    { kind: 'branch', id: 'scenes', label: '按场景', icon: 'scene', opened: true, children: byScene(refs) },
  ]
}

/** What a node is called — in the record of which branches are open, and as the row selected. */
export const keyOf = (node: TreeNode | TreeSelection): string =>
  node.kind === 'branch'
    ? node.id
    : node.kind === 'lesson'
      ? `lesson:${node.lesson.number}`
      : node.kind === 'planned'
        ? `planned:${node.item.id}`
        : `scene:${node.ref.build.id}:${node.ref.scene.id}`

/** The branches a tree starts with open, as its nodes say. */
export function firstOpen(nodes: TreeNode[]): string[] {
  return nodes.flatMap((node) =>
    node.kind === 'branch' || node.kind === 'lesson'
      ? [...(node.opened ? [keyOf(node)] : []), ...firstOpen(node.children)]
      : [],
  )
}

/** How many scenes can be opened under a node. */
export function openable(node: TreeNode): number {
  if (node.kind === 'scene') return 1
  if (node.kind === 'lesson' || node.kind === 'branch') return node.children.reduce((sum, child) => sum + openable(child), 0)
  return 0
}

/** What is still to come under a node. */
export const plannedCount = (node: TreeNode): number =>
  node.kind === 'planned'
    ? 1
    : node.kind === 'lesson' || node.kind === 'branch'
      ? node.children.reduce((sum, child) => sum + plannedCount(child), 0)
      : 0
