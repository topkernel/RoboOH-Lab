/**
 * The simulation bench (`design §4.5 ①`), laid out as a workbench: the course and its scenes in
 * a tree on the left, the panel a sentence is typed into beside it, the viewport taking all the
 * room that is left, and a rail on the right for what goes on under the viewport.
 *
 * The viewport is the Sim Host in an iframe; everything this page shows about the scene comes
 * from what the Sim Host reports (design §4.5: "the UI trusts only this list").
 */

import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react'
import type { PolicyFile } from '../shared/protocol'
import { fetchBuilds, type BuildMeta } from './catalog'
import { CommandPanel, describeResult, type Entry } from './CommandPanel'
import { CourseTree } from './CourseTree'
import { keyOf, LESSONS, type Bench, type Lesson, type SceneRef, type TreeSelection } from './course'
import { DetailPanel, FlowPanel, KeysPanel, type DockTab } from './Dock'
import { Branch, Book, Eye, File, FileUp, Keyboard, Maximize, Monitor, Next, PanelLeft, Pause, Play, Push, Reset, Sparkles, Stack } from './icons'
import type { Facts, Names, Step } from './lesson'
import { LessonPane } from './LessonPane'
import { keepProgress, keepReading, lessonTexts, readProgress, readReading, type Progress } from './lessons'
import { presets, type Preset } from './presets'
import { SimClient } from './simClient'

const BENCHES: [Bench, string][] = [
  ['仿真台', '先有一个能动起来的机器人'],
  ['采集台', '做示范，攒数据'],
  ['训练台', '让模型从数据里学'],
  ['评测台', '看它学得怎么样'],
  ['部署台', '把模型放到机器人上'],
]

type RailTab = DockTab | 'internals' | 'viewport' | 'lesson'

/** The panels on the viewport's left, which share the room with it. */
type Left = 'tree' | 'lesson' | 'command'
const LEFT: Left[] = ['tree', 'lesson', 'command']

/** What the policy menu lists a person's own model as: it is not a policy the scene came with. */
const OWN = '__own__'

const RAIL: { tab: RailTab; label: string; title: string; icon: () => ReactNode }[] = [
  { tab: 'viewport', label: '仿真', title: '只看画面：收起两侧的面板', icon: Monitor },
  { tab: 'lesson', label: '讲义', title: '读这一讲的讲义，照着它动手；还没有在读的一讲时，从第一讲读起', icon: Book },
  { tab: 'internals', label: '看内部', title: '画面里的数字、场景文件和正在运行的代码（快捷键 I）', icon: Eye },
  { tab: 'flow', label: '链路', title: '每个控制步里发生的事', icon: Branch },
  { tab: 'scene', label: '场景', title: '选中的场景、一讲，或一项还没接入的东西', icon: File },
  { tab: 'keys', label: '按键', title: '怎么用键盘操作', icon: Keyboard },
]

/** Whether an episode that ended this way finished its task. A time limit is not a finish. */
const finished = (endedBy: string | null): boolean => endedBy !== null && endedBy !== 'time_out'

/** Below this width the side panels start closed: the viewport gets the room. */
const ROOMY = 1180
/** The picture keeps at least this much of it, whatever is open beside and over it. */
const PICTURE_MIN = 460
/** What "看内部" takes off the viewport's right when it is open. */
const INTERNALS_WIDTH = 480
/** What a lesson's reading pane takes on the viewport's left: about thirty characters a line. */
const LESSON_WIDTH = 480

export function SimBench() {
  const [client] = useState(() => new SimClient())
  useSyncExternalStore(
    (changed) => client.subscribe(changed),
    () => client.revision,
  )
  const [builds, setBuilds] = useState<BuildMeta[] | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [chosen, setChosen] = useState<SceneRef | null>(null)
  const [entries, setEntries] = useState<Entry[]>([])
  const [asked, setAsked] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [treeOpen, setTreeOpen] = useState(() => window.innerWidth >= ROOMY)
  const [commandOpen, setCommandOpen] = useState(() => window.innerWidth >= ROOMY)
  const [dock, setDock] = useState<DockTab | null>(null)
  const [selectionId, setSelectionId] = useState<string | null>(null)
  const [selection, setSelection] = useState<TreeSelection | null>(null)
  // A person's own model once it has run in the scene shown, kept so that it can be chosen
  // again after another policy was; and the file just picked, until the Sim Host has said.
  const [own, setOwn] = useState<{ slot: string | null; file: PolicyFile } | null>(null)
  const picked = useRef<PolicyFile | null>(null)
  const ownInput = useRef<HTMLInputElement>(null)
  const bundleInput = useRef<HTMLInputElement>(null)
  const stage = useRef<HTMLElement>(null)
  // The lesson being read, whether its pane is open, and what has been done of each lesson's
  // experiment: kept from one visit to the next, as the tree's open branches are.
  const [reading, setReading] = useState<number | null>(() => readReading())
  const [lessonOpen, setLessonOpen] = useState(() => readReading() !== null)
  const [progress, setProgress] = useState<Progress>(() => readProgress())
  // How many instructions have been run from this page, and which step of a lesson ran the last
  // one: its record is shown under that step.
  const [runs, setRuns] = useState(0)
  const [log, setLog] = useState<{ lab: number; step: number } | null>(null)

  useEffect(() => keepProgress(progress), [progress])
  useEffect(() => keepReading(reading), [reading])

  useEffect(() => {
    fetchBuilds()
      .then((list) => {
        setBuilds(list)
        const build = list[0]
        const scene = build?.scenes[0]
        if (build && scene) setChosen({ build, scene })
      })
      .catch((error: unknown) => setFailure(error instanceof Error ? error.message : String(error)))
  }, [])

  // The viewport needs its element on the page; it is created with the client.
  const viewport = useMemo(
    () => ({
      ref(element: HTMLDivElement | null) {
        if (element && element.firstChild !== client.frame) element.append(client.frame)
      },
    }),
    [client],
  )

  const refs = useMemo(
    () => builds?.flatMap((build) => build.scenes.map((scene) => ({ build, scene }))) ?? [],
    [builds],
  )
  const loaded = client.loaded
  const state = client.state
  // Whether the demonstration is on is the Sim Host's word, as its telemetry says, not the
  // toggle's: a scene without one cannot be switched on, whatever was asked of it.
  const demo = state?.demo ?? false
  const ended = client.lastEnd
  const scene = chosen?.scene ?? null
  // The scene in the viewport, as of the latest drawing: for what runs after a wait.
  const chosenRef = useRef<SceneRef | null>(chosen)
  chosenRef.current = chosen
  const features = loaded?.features ?? []
  const plans = useMemo(() => presets.filter((plan) => scene && plan.scenes.includes(scene.id)), [scene])
  const currentId = chosen ? keyOf({ kind: 'scene', ref: chosen }) : null
  const held = state?.frozen_by ?? null
  const heldLabel = held ? (scene?.terminations[held] ?? held) : ''
  const running = state?.phase === 'running'

  const open = (ref: SceneRef, policyId?: string): void => {
    setChosen(ref)
    setEntries([])
    setAsked(null)
    setOwn(null)
    picked.current = null
    setLog(null)
    client.load({ build_id: ref.build.id, project_id: ref.scene.project_id, scene_id: ref.scene.id, ...(policyId === undefined ? {} : { policy_id: policyId }) })
  }

  // A bundle opened from a person's own files is in no list of scenes. The Sim Host sends the
  // bundle's own account of itself, and that stands in for the list's entry, so that the title
  // bar, the keys and the panels know what is in the viewport.
  useEffect(() => {
    const account = loaded?.bundle
    if (!loaded || !account) return
    if (chosen && keyOf({ kind: 'scene', ref: chosen }) === `scene:${loaded.build_id}:${loaded.scene_id}`) return
    const scene = account.scenes.find((own) => own.id === loaded.scene_id && own.project_id === loaded.project_id)
    if (scene) {
      setChosen({ build: { id: loaded.build_id, name: account.name, description: account.description, scenes: account.scenes }, scene })
    }
    // Only what the Sim Host said makes this act; `chosen` is read, not depended on.
  }, [loaded])

  // The file just picked is the Sim Host's to judge: kept once it is running, forgotten when
  // it is refused.
  useEffect(() => {
    const file = loaded?.policy_file
    const waiting = picked.current
    if (file && waiting && waiting.name === file.name && waiting.bytes.byteLength === file.size) {
      setOwn({ slot: loaded.policy_id, file: waiting })
      picked.current = null
    }
  }, [loaded])
  useEffect(() => {
    if (client.error) picked.current = null
  }, [client.error])

  // The first scene is asked for once the Sim Host says it is ready — once: a scene whose
  // loading is already asked for is not asked for again, whatever StrictMode does with effects
  // in development, and whatever a person chose while the first load was still on its way.
  useEffect(() => {
    if (!client.ready || !chosen || loaded) return
    if (client.asked?.build_id === chosen.build.id && client.asked.scene_id === chosen.scene.id) return
    open(chosen)
    // `open` acts on the client and the state setters, neither of which changes.
  }, [client.ready, chosen, loaded])

  // Of the panels on the left, the one asked for longest ago gives way when they do not fit.
  const latest = useRef<Record<Left, number>>({ tree: 2, lesson: 3, command: 1 })
  const note = (which: Left): void => {
    latest.current[which] = Math.max(...Object.values(latest.current)) + 1
  }

  // A lesson is read in its own pane beside the viewport: to select one is to open it there.
  const read = (lesson: Lesson): void => {
    note('lesson')
    setSelectionId(keyOf({ kind: 'lesson', lesson }))
    setSelection({ kind: 'lesson', lesson })
    setReading(lesson.number)
    setLessonOpen(true)
    // The scene panel, were it telling of a lesson, would only repeat what the pane says now.
    setDock((open) => (open === 'scene' ? null : open))
  }

  const select = (picked: TreeSelection): void => {
    if (picked.kind === 'lesson') {
      read(picked.lesson)
      return
    }
    setSelectionId(keyOf(picked))
    setSelection(picked)
    // A scene goes to the viewport; a thing still to come is told of in the scene panel.
    if (picked.kind === 'scene') open(picked.ref)
    else showDock('scene')
  }

  /** The plan an instruction is of, as the command panel matches one; −1 where there is none. */
  const planIndex = (text: string): number => {
    const wanted = text.replace(/[\s，。！？,.!?]/g, '')
    return plans.findIndex((plan) => wanted.includes(plan.instruction.replace(/\s/g, '')))
  }

  // `from` is the step of a lesson's experiment that asked for the plan: its record is kept for
  // that step, where it is shown again. The plan is given, not looked up among the scene's: a
  // step may have opened its scene a moment before, and this page has not drawn it yet.
  const run = async (plan: Preset, from: { lab: number; step: number } | null = null): Promise<void> => {
    setBusy(true)
    setLog(from)
    setRuns((count) => count + 1)
    setEntries([])
    setAsked(plan.instruction)
    // A plan begins with a new episode — and the reset is not taken as done by the clock. It
    // lands on the Sim Host's next frame, later on a slow machine; a move that straddles it is
    // taken there for the end of the episode, which stops the simulation. So the telemetry is
    // waited for to name another episode, and then to say the simulation runs.
    if (client.state === null) await client.when((state) => state !== null, 10000)
    const episode = client.state?.episode ?? null
    // Left standing still, it would take the reset standing still too: it is set going first.
    if (client.state !== null && client.state.phase !== 'running') client.send({ type: 'play' })
    client.send({ type: 'reset' })
    await client.when((state) => state !== null && state.episode !== episode, 10000)
    // A plan needs the simulation running; a person may have left it paused.
    if (client.state?.phase !== 'running') client.send({ type: 'play' })
    await client.when((state) => state?.phase === 'running', 5000)
    try {
      await plan.run({
        call: async (name, args) => {
          setEntries((list) => [...list, { kind: 'call', name, args: args ?? {} }])
          const result = await client.call(name, args)
          setEntries((list) => [...list, { kind: 'result', ok: result.call_ok, ...describeResult(name, result) }])
          return result
        },
        say: (text) => setEntries((list) => [...list, { kind: 'thought', text }]),
      })
    } catch (error) {
      setEntries((list) => [
        ...list,
        { kind: 'note', text: `计划中断：${error instanceof Error ? error.message : String(error)}` },
      ])
    }
    setBusy(false)
  }

  const submit = (text: string): void => {
    const index = planIndex(text)
    const plan = index < 0 ? undefined : plans[index]
    if (!plan) {
      setAsked(text)
      setEntries([
        {
          kind: 'note',
          text: `这一句我还没有对应的计划。现在能做的：「${plans.map((plan) => plan.instruction).join('」「')}」。`,
        },
      ])
      return
    }
    void run(plan)
  }

  const internals = client.internalsOpen
  // The picture keeps its room, whatever is opened beside and over it, and however the window
  // is sized since. Measured after the layout and before it is drawn, so that it never shows
  // narrow: where the panels on the left do not all fit, the one asked for longest ago gives
  // way — but not a lesson that is the only one left: it has to be read, and the picture takes
  // what remains.
  const [sized, setSized] = useState(0)
  useEffect(() => {
    const again = (): void => setSized((count) => count + 1)
    window.addEventListener('resize', again)
    return () => window.removeEventListener('resize', again)
  }, [])
  useLayoutEffect(() => {
    const picture = (stage.current?.clientWidth ?? Infinity) - (internals ? INTERNALS_WIDTH : 0)
    if (picture >= PICTURE_MIN) return
    const open = LEFT.filter((which) => (which === 'tree' ? treeOpen : which === 'lesson' ? lessonOpen : commandOpen)).sort((a, b) => latest.current[a] - latest.current[b])
    const first = open[0]
    if (first === undefined || (first === 'lesson' && open.length === 1)) return
    if (first === 'tree') setTreeOpen(false)
    else if (first === 'lesson') setLessonOpen(false)
    else setCommandOpen(false)
  }, [dock, treeOpen, commandOpen, lessonOpen, internals, sized])

  const showTree = (): void => {
    note('tree')
    setTreeOpen(true)
  }

  const showCommand = (): void => {
    note('command')
    setCommandOpen(true)
  }

  // The lesson read last, opened again; the first one where none was.
  const showLesson = (): void => {
    const lesson = LESSONS.find((own) => own.number === reading) ?? LESSONS[0]
    if (!lesson) return
    if (lesson.number === reading) {
      note('lesson')
      setLessonOpen(true)
    } else read(lesson)
  }

  // The rail is one choice at a time, as a workbench's is: "看内部" or a docked panel.
  const showInternals = (open: boolean): void => {
    if (open) setDock(null)
    client.internals(open)
  }

  const showDock = (tab: DockTab): void => {
    if (internals) client.internals(false)
    setDock((open) => (open === tab ? null : tab))
  }

  const toggleInternals = (): void => showInternals(!internals)

  const onlyViewport = (): void => {
    setTreeOpen(false)
    setLessonOpen(false)
    setCommandOpen(false)
    setDock(null)
    client.internals(false)
  }

  const policy = scene?.policies ?? []
  const ownName = own?.file.name ?? loaded?.policy_file?.name ?? null
  const loadPolicy = (policyId: string | null, file?: PolicyFile): void => {
    if (!chosen) return
    // With a file and no policy selected, the scene's own choice of slot is the one taken.
    const id = file && policyId === null ? undefined : policyId
    client.load({ build_id: chosen.build.id, project_id: chosen.scene.project_id, scene_id: chosen.scene.id, policy_id: id }, file)
  }
  // Into the slot of the policy now selected.
  const pickOwn = async (file: File): Promise<void> => {
    const next: PolicyFile = { name: file.name, bytes: await file.arrayBuffer() }
    picked.current = next
    loadPolicy(loaded?.policy_id ?? null, next)
  }
  const push = features.includes('push') ? (scene?.push?.label ?? '推一下') : null
  const standing = state ? (held ? '停在最后一帧' : running ? '运行中' : '已暂停') : '还没有加载场景'
  // ── a lesson's experiment: what its buttons do, and what counts as done ──────────────────

  /** The scene a lesson names, by its id — `build/scene` where two share an id. */
  const sceneCalled = (want: string): SceneRef | null => {
    const cut = want.indexOf('/')
    const build = cut < 0 ? null : want.slice(0, cut)
    const id = cut < 0 ? want : want.slice(cut + 1)
    return refs.find((ref) => ref.scene.id === id && (build === null || ref.build.id === build)) ?? null
  }

  // How the scenes, their policies and their terminations are named, for what a step says.
  const names: Names = {
    scene: (id) => sceneCalled(id)?.scene.name ?? null,
    policy: (id) => (id === OWN ? '你自己的模型' : (scene?.policies.find((policy) => policy.id === id)?.name ?? null)),
    termination: (id) => scene?.terminations[id] ?? id,
  }

  // What the Sim Host last said, as the steps of an experiment ask of it. All of it is its word.
  const facts: Facts = {
    scene: loaded ? { build: loaded.build_id, id: loaded.scene_id } : null,
    policy: loaded?.policy_file ? OWN : (loaded?.policy_id ?? null),
    running,
    held: held !== null,
    internals,
    demo,
    panels: [...(commandOpen ? (['command'] as const) : []), ...(dock === 'flow' || dock === 'keys' ? ([dock] as const) : []), ...(dock === 'scene' && selection?.kind === 'scene' ? (['scene'] as const) : [])],
    steps: state?.episode_steps ?? 0,
    edits: loaded?.edits.length ?? 0,
    runs,
    finishes: client.finishes,
    ends: client.ends,
    typed: client.typings,
    ended: client.lastEnd?.terminated_by ?? null,
  }

  /** Why a step's button cannot do what it says; null where it can. */
  const cannot = (step: Step): string | null => {
    const doing = step.do
    if (!doing) return null
    // The scenes are read from the site; until the list has come, nothing can be said of one.
    if (builds === null && (doing.scene !== undefined || doing.policy !== undefined || doing.instruction !== undefined)) return 'Lab 的场景清单还在读取，稍等一下'
    if (doing.scene !== undefined && !sceneCalled(doing.scene)) return `Lab 里没有 id 为「${doing.scene}」的场景`
    // A policy, or an instruction, belongs to the scene the step opens where it opens one, and
    // to the scene in the viewport where it does not.
    const where = doing.scene !== undefined ? (sceneCalled(doing.scene)?.scene ?? null) : (chosen?.scene ?? null)
    if (doing.policy !== undefined && !where?.policies.some((policy) => policy.id === doing.policy)) {
      return `「${where?.name ?? doing.scene}」这个场景里没有 id 为「${doing.policy}」的策略`
    }
    if (doing.demo && !where?.demo) return `「${where?.name ?? doing.scene}」这个场景没有自带演示`
    if (doing.instruction !== undefined) {
      const plan = presets.find((own) => own.instruction === doing.instruction)
      if (!plan) return `Lab 里还没有「${doing.instruction}」这句指令对应的计划`
      if (!plan.scenes.includes(where?.id ?? '')) {
        const homes = refs.filter((ref) => plan.scenes.includes(ref.scene.id)).map((ref) => ref.scene.name)
        return `「${doing.instruction}」是${homes.map((home) => `「${home}」`).join('、')}这个场景的指令：先打开它`
      }
    }
    return null
  }

  // Does what a step's button says, in the order the button says it. A scene it opens is waited
  // for, so that nothing is done in the scene that was there before.
  const perform = async (lab: number, index: number, step: Step): Promise<void> => {
    const doing = step.do
    if (!doing) return
    // The scene the step is in: the one it opens, or else the one in the viewport — read as of
    // this moment, not as of the click that started this function.
    let ref = chosenRef.current
    let up = true
    if (doing.scene !== undefined) {
      ref = sceneCalled(doing.scene)
      if (ref) {
        open(ref, doing.policy)
        up = await client.settled({ build_id: ref.build.id, scene_id: ref.scene.id })
      }
    } else if (doing.policy !== undefined && ref) {
      // Another policy is the scene loaded again: waited for as a scene is.
      client.load({ build_id: ref.build.id, project_id: ref.scene.project_id, scene_id: ref.scene.id, policy_id: doing.policy })
      up = await client.settled({ build_id: ref.build.id, scene_id: ref.scene.id })
    }
    // Nothing else the step says is done where the scene it is in did not come up.
    if (!up) return
    // Asked for, not taken as done: a step that expects it waits for the Sim Host to say so.
    if (doing.demo !== undefined) client.send({ type: 'demo', enabled: doing.demo })
    if (doing.panel === 'command') showCommand()
    else if (doing.panel === 'scene') showScenePanel(ref)
    else if (doing.panel) showDock(doing.panel)
    if (doing.internals !== undefined) showInternals(doing.internals)
    if (doing.reset) client.send({ type: 'reset' })
    if (doing.play !== undefined) client.send({ type: doing.play ? 'play' : 'pause' })
    if (doing.instruction !== undefined && ref) {
      const plan = presets.find((own) => own.instruction === doing.instruction && own.scenes.includes(ref.scene.id))
      if (plan) await run(plan, { lab, step: index })
    }
  }

  // The scene panel tells of the scene in the viewport — not of the lesson read beside it,
  // though that is what the tree has selected while a lesson is read.
  const showScenePanel = (ref: SceneRef | null): void => {
    if (ref) {
      setSelectionId(keyOf({ kind: 'scene', ref }))
      setSelection({ kind: 'scene', ref })
    }
    showDock('scene')
  }

  const mark = (lab: number, index: number, isDone: boolean): void => {
    if (reading === null) return
    const key = `${lab}:${index}`
    setProgress((kept) => {
      const had = kept[reading] ?? []
      return { ...kept, [reading]: isDone ? (had.includes(key) ? had : [...had, key]) : had.filter((own) => own !== key) }
    })
  }

  const restart = (lab: number): void => {
    if (reading === null) return
    setProgress((kept) => ({ ...kept, [reading]: (kept[reading] ?? []).filter((key) => !key.startsWith(`${lab}:`)) }))
  }

  const readable = reading !== null ? (LESSONS.find((lesson) => lesson.number === reading) ?? null) : null
  const columns = {
    '--tree': treeOpen ? '268px' : '0px',
    '--lesson': lessonOpen ? `${LESSON_WIDTH}px` : '0px',
    '--command': commandOpen ? '396px' : '0px',
    '--dock': dock ? '340px' : '0px',
  } as CSSProperties

  return (
    <div className="workbench">
      <header className="topbar">
        <div className="topbar-left">
          <span className="brand">
            <i className="brand-mark" aria-hidden="true" />
            RoboSim
          </span>
          <nav className="topbar-nav" aria-label="五个台">
            {BENCHES.map(([bench, what], k) => (
              <button
                key={bench}
                type="button"
                className={k === 0 ? 'is-here' : 'is-locked'}
                disabled={k !== 0}
                title={k === 0 ? what : `${what}（还没开始做）`}
              >
                {bench}
              </button>
            ))}
          </nav>
        </div>
        <div className="topbar-title">
          <i className={`dot ${held ? 'is-held' : running ? 'is-on' : 'is-off'}`} aria-hidden="true" />
          {scene?.name ?? '未加载场景'}
          {loaded?.local && (
            <span className="tag is-local" title="这个场景包来自你打开的 zip，只在这个页面里有效；左侧的树里没有它。要留下它：提交到站点的 sim/ 目录。">
              本地场景包
            </span>
          )}
          {!!loaded?.edits.length && (
            <span
              className="tag is-edited"
              title="视口里的场景在按你改过的描述文件运行。要改回去：打开「看内部」，进「场景文件」。"
            >
              描述文件已改 {loaded.edits.length} 处
            </span>
          )}
        </div>
        <div className="topbar-actions">
          <button
            type="button"
            className={`btn-run${running && !held ? ' is-pausing' : ''}`}
            disabled={!loaded}
            onClick={() => client.send({ type: held ? 'reset' : running ? 'pause' : 'play' })}
          >
            {held ? (
              <>
                <Next /> 下一回合
              </>
            ) : running ? (
              <>
                <Pause /> 暂停
              </>
            ) : (
              <>
                <Play /> 运行
              </>
            )}
          </button>
          <button
            type="button"
            className="btn-icon"
            title="重置：新的一回合从场景的开始状态来"
            aria-label="重置"
            disabled={!loaded}
            onClick={() => client.send({ type: 'reset' })}
          >
            <Reset size={15} />
          </button>
          {features.includes('demo') && (
            <button
              type="button"
              className={`btn-toggle${demo ? ' is-on' : ''}`}
              aria-pressed={demo}
              onClick={() => client.send({ type: 'demo', enabled: !demo })}
            >
              演示模式
            </button>
          )}
          <button type="button" className={`btn-toggle${internals ? ' is-on' : ''}`} aria-pressed={internals} onClick={toggleInternals}>
            看内部
          </button>
          <input
            ref={bundleInput}
            type="file"
            accept=".zip,application/zip"
            hidden
            aria-label="要打开的场景包"
            onChange={(event) => {
              const file = event.target.files?.[0]
              // Cleared, so that picking the same file again asks again.
              event.target.value = ''
              if (file) client.openBundle(file)
            }}
          />
          <button
            type="button"
            className={`btn-icon${loaded?.local ? ' is-on' : ''}`}
            title="打开本地场景包：在这里用「看内部 → 场景文件 → 另存为场景包」存出来的 zip，或者把一个场景包目录压成的 zip。它只在这个页面里有效，刷新之后要重新打开；左侧的树里没有它。"
            aria-label="打开本地场景包"
            aria-pressed={loaded?.local ? true : undefined}
            onClick={() => bundleInput.current?.click()}
          >
            <Stack />
          </button>
          {policy.length > 0 && (
            <>
              <input
                ref={ownInput}
                type="file"
                accept=".onnx"
                hidden
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  // Cleared, so that picking the same file again asks again.
                  event.target.value = ''
                  if (file) void pickOwn(file)
                }}
              />
              <button
                type="button"
                className={`btn-icon${loaded?.policy_file ? ' is-on' : ''}`}
                title="载入本地 ONNX：选一个自己训练出来的模型，放到这个场景的策略位上跑。输入是观测向量，输出是动作，维数要对得上；文件只留在这个页面里。"
                aria-label="载入本地 ONNX"
                aria-pressed={loaded?.policy_file ? true : undefined}
                disabled={!loaded}
                onClick={() => ownInput.current?.click()}
              >
                <FileUp />
              </button>
            </>
          )}
          {(policy.length > 1 || ownName) && (
            <label className="topbar-select">
              策略
              <select
                value={loaded?.policy_file ? OWN : (loaded?.policy_id ?? '')}
                onChange={(event) => {
                  if (event.target.value === OWN) {
                    if (own) loadPolicy(own.slot, own.file)
                  } else loadPolicy(event.target.value)
                }}
              >
                {policy.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))}
                {ownName && <option value={OWN}>本地 · {ownName}</option>}
              </select>
            </label>
          )}
        </div>
      </header>

      <div className="workbench-body" style={columns}>
        {treeOpen && (
          <aside className="tree-pane" aria-label="课程与场景">
            <header className="panel-head">
              <h2>资源</h2>
              <div className="panel-tools">
                <button type="button" title="收起" aria-label="收起课程与场景" onClick={() => setTreeOpen(false)}>
                  <PanelLeft />
                </button>
              </div>
            </header>
            <div className="tree-scroll">
              {failure && <p className="failure">{failure}</p>}
              {builds === null && !failure && <p className="muted pad">正在读取场景…</p>}
              <CourseTree refs={refs} current={currentId} selected={selectionId} onSelect={select} />
            </div>
          </aside>
        )}

        {lessonOpen && readable && (
          <LessonPane
            lesson={readable}
            text={lessonTexts[readable.number] ?? null}
            done={progress[readable.number] ?? []}
            facts={facts}
            busy={busy}
            names={names}
            cannot={cannot}
            log={log ? { ...log, asked, entries } : null}
            onDo={(lab, index, step) => void perform(lab, index, step)}
            onDone={mark}
            onRestart={restart}
            onLesson={(number) => {
              const lesson = LESSONS.find((own) => own.number === number)
              if (lesson) read(lesson)
            }}
            onScene={(id) => {
              const ref = sceneCalled(id)
              if (ref) open(ref)
            }}
            onClose={() => setLessonOpen(false)}
          />
        )}

        {commandOpen && (
          <CommandPanel
            asked={asked}
            entries={entries}
            busy={busy}
            plans={plans}
            onRun={(index) => plans[index] && void run(plans[index])}
            onSubmit={submit}
            onClear={() => {
              setEntries([])
              setAsked(null)
            }}
            onClose={() => setCommandOpen(false)}
          />
        )}

        <main className={`stage${internals ? ' is-internals' : ''}`} ref={stage}>
          <div className="stage-viewport" ref={viewport.ref} />
          <div className="stage-tools">
            {!treeOpen && (
              <button type="button" title="课程与场景" aria-label="展开课程与场景" onClick={showTree}>
                <PanelLeft />
              </button>
            )}
            {!commandOpen && (
              <button type="button" title="一句话指挥" aria-label="展开一句话指挥" onClick={showCommand}>
                <Sparkles />
              </button>
            )}
            {!lessonOpen && (
              <button type="button" title="讲义" aria-label="展开讲义" onClick={showLesson}>
                <Book />
              </button>
            )}
          </div>
          <button
            type="button"
            className="stage-focus"
            title="只看画面：收起两侧的面板"
            aria-label="只看画面"
            onClick={onlyViewport}
          >
            <Maximize />
          </button>
          {held ? (
            <div className="stage-end" role="status">
              <strong>
                {finished(held) ? '任务完成' : '回合结束'} — {heldLabel}
              </strong>
              <span>画面停在最后一帧：打开「看内部」能看个究竟，准备好了就点「下一回合」。</span>
            </div>
          ) : (
            !client.typed &&
            features.includes('keyboard') && (
              <div className="stage-hint" aria-hidden="true">
                点击画面，然后用键盘操作
              </div>
            )
          )}
          <div className="transport" role="status" aria-label="回合状态">
            <span className="transport-state">
              <i className={`dot ${held ? 'is-held' : running ? 'is-on' : 'is-off'}`} aria-hidden="true" />
              {standing}
            </span>
            {state && (
              <>
                <span>
                  回合 <b>{state.episode}</b>
                </span>
                <span>
                  步 <b>{state.episode_steps}</b>
                </span>
                <span>
                  <b>{state.episode_time.toFixed(2)}</b> s
                </span>
                <span className="transport-gap" aria-hidden="true" />
                <span className="transport-fps">
                  <b>{state.fps}</b> fps · 实时 ×<b>{state.real_time_factor.toFixed(2)}</b>
                </span>
              </>
            )}
            {(push || loaded) && <span className="transport-gap" aria-hidden="true" />}
            {push && (
              <button type="button" onClick={() => client.send({ type: 'push' })}>
                <Push /> {push}
              </button>
            )}
            <button type="button" disabled={!loaded} onClick={() => client.send({ type: 'reset' })}>
              <Reset /> 重置
            </button>
          </div>
          {client.error && (
            <p className="failure stage-failure" role="alert">
              {client.error.reason}
              {client.error.fix ? ` 修法：${client.error.fix}` : ''}
            </p>
          )}
        </main>

        {dock === 'flow' && (
          <FlowPanel scene={scene} loaded={loaded} state={state} ended={ended} onInternals={toggleInternals} onClose={() => setDock(null)} />
        )}
        {dock === 'scene' && (
          <DetailPanel
            selection={selection}
            isShown={selection?.kind === 'scene' && keyOf(selection) === currentId}
            own={selection?.kind === 'scene' && keyOf(selection) === currentId ? (loaded?.policy_file ?? null) : null}
            edits={selection?.kind === 'scene' && keyOf(selection) === currentId ? (loaded?.edits ?? null) : null}
            onOpen={select}
            onSelectLesson={(lesson) => lesson && select({ kind: 'lesson', lesson })}
            onReadLesson={read}
            onClose={() => setDock(null)}
          />
        )}
        {dock === 'keys' && <KeysPanel scene={scene} onClose={() => setDock(null)} />}

        <nav className="rail" aria-label="面板">
          {RAIL.map(({ tab, label, title, icon: Icon }) => {
            const active = tab === 'internals' ? internals : tab === 'lesson' ? lessonOpen : tab === 'viewport' ? !dock && !internals && !lessonOpen : dock === tab
            return (
              <button
                key={label}
                type="button"
                className={`rail-item${active ? ' is-active' : ''}`}
                title={title}
                aria-pressed={active}
                onClick={() => {
                  if (tab === 'internals') toggleInternals()
                  else if (tab === 'viewport') onlyViewport()
                  else if (tab === 'lesson') {
                    if (lessonOpen) setLessonOpen(false)
                    else showLesson()
                  } else showDock(tab)
                }}
              >
                <Icon />
                <span>{label}</span>
              </button>
            )
          })}
        </nav>
      </div>

      <footer className="statusbar">
        <span className="status">
          <i className={`dot ${held ? 'is-held' : running ? 'is-on' : 'is-off'}`} aria-hidden="true" />
          {state ? (held ? '回合结束' : running ? '运行中' : '已暂停') : '未加载'}
        </span>
        {ended && !held && (
          <span className="status">
            上一回合：{finished(ended.terminated_by) ? '任务完成' : '回合结束'} — {ended.label ?? ended.terminated_by ?? ''}
          </span>
        )}
        <span className="statusbar-right">
          <span>{client.backend ? '后端 已连接' : '后端 未连接（内置场景不需要后端）'}</span>
          {client.engineVersion && <span>引擎 mjswan {client.engineVersion}</span>}
        </span>
      </footer>
    </div>
  )
}
