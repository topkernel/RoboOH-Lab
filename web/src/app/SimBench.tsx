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
import { keyOf, type Bench, type SceneRef, type TreeSelection } from './course'
import { DetailPanel, FlowPanel, KeysPanel, type DockTab } from './Dock'
import { Branch, Eye, File, FileUp, Keyboard, Maximize, Monitor, Next, PanelLeft, Pause, Play, Push, Reset, Sparkles, Stack } from './icons'
import { presets } from './presets'
import { SimClient } from './simClient'

const BENCHES: [Bench, string][] = [
  ['仿真台', '先有一个能动起来的机器人'],
  ['采集台', '做示范，攒数据'],
  ['训练台', '让模型从数据里学'],
  ['评测台', '看它学得怎么样'],
  ['部署台', '把模型放到板子上'],
]

type RailTab = DockTab | 'internals' | 'viewport'

/** What the policy menu lists a person's own model as: it is not a policy the scene came with. */
const OWN = '__own__'

const RAIL: { tab: RailTab; label: string; title: string; icon: () => ReactNode }[] = [
  { tab: 'viewport', label: '仿真', title: '只看画面：收起两侧的面板', icon: Monitor },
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

export function SimBench() {
  const [client] = useState(() => new SimClient())
  useSyncExternalStore(
    (changed) => client.subscribe(changed),
    () => client.revision,
  )
  const [builds, setBuilds] = useState<BuildMeta[] | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [chosen, setChosen] = useState<SceneRef | null>(null)
  const [demo, setDemo] = useState(false)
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
  const ended = client.lastEnd
  const scene = chosen?.scene ?? null
  const features = loaded?.features ?? []
  const plans = useMemo(() => presets.filter((plan) => scene && plan.scenes.includes(scene.id)), [scene])
  const currentId = chosen ? keyOf({ kind: 'scene', ref: chosen }) : null
  const held = state?.frozen_by ?? null
  const heldLabel = held ? (scene?.terminations[held] ?? held) : ''
  const running = state?.phase === 'running'

  const open = (ref: SceneRef): void => {
    setChosen(ref)
    setDemo(false)
    setEntries([])
    setAsked(null)
    setOwn(null)
    picked.current = null
    client.load({ build_id: ref.build.id, project_id: ref.scene.project_id, scene_id: ref.scene.id })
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

  // The first scene is asked for once the Sim Host says it is ready — once, whatever StrictMode
  // does with effects in development.
  const askedOnce = useRef<string | null>(null)
  useEffect(() => {
    if (!client.ready || !chosen || loaded || askedOnce.current === chosen.scene.id) return
    askedOnce.current = chosen.scene.id
    open(chosen)
    // `open` acts on the client and the state setters, neither of which changes.
  }, [client.ready, chosen, loaded])

  const select = (picked: TreeSelection): void => {
    setSelectionId(keyOf(picked))
    setSelection(picked)
    // A scene goes to the viewport; a lesson, or a thing still to come, is shown nowhere else.
    if (picked.kind === 'scene') open(picked.ref)
    else showDock('scene')
  }

  const run = async (index: number): Promise<void> => {
    const plan = plans[index]
    if (!plan) return
    setBusy(true)
    setEntries([])
    setAsked(plan.instruction)
    client.send({ type: 'reset' })
    await new Promise((done) => setTimeout(done, 400))
    // A plan needs the simulation running; a person may have left it paused.
    if (client.state?.phase === 'paused') client.send({ type: 'play' })
    await new Promise((done) => setTimeout(done, 200))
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
    const wanted = text.replace(/[\s，。！？,.!?]/g, '')
    const index = plans.findIndex((plan) => wanted.includes(plan.instruction.replace(/\s/g, '')))
    if (index < 0) {
      setAsked(text)
      setEntries([
        {
          kind: 'note',
          text: `这一句我还没有对应的计划。现在能做的：「${plans.map((plan) => plan.instruction).join('」「')}」。`,
        },
      ])
      return
    }
    void run(index)
  }

  const internals = client.internalsOpen
  // The picture keeps its room, whatever is opened beside and over it. Measured after the layout
  // and before it is drawn, so that it never shows narrow: where both left panels do not fit,
  // the one asked for last stays; past that the command panel goes before the tree.
  const latest = useRef<'tree' | 'command'>('tree')
  useLayoutEffect(() => {
    const picture = (stage.current?.clientWidth ?? Infinity) - (internals ? INTERNALS_WIDTH : 0)
    if (picture >= PICTURE_MIN) return
    if (treeOpen && commandOpen) {
      if (latest.current === 'tree') setCommandOpen(false)
      else setTreeOpen(false)
    } else if (commandOpen) setCommandOpen(false)
    else if (treeOpen) setTreeOpen(false)
  }, [dock, treeOpen, commandOpen, internals])

  const showTree = (): void => {
    latest.current = 'tree'
    setTreeOpen(true)
  }

  const showCommand = (): void => {
    latest.current = 'command'
    setCommandOpen(true)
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
  const columns = {
    '--tree': treeOpen ? '268px' : '0px',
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
              onClick={() => {
                client.send({ type: 'demo', enabled: !demo })
                setDemo(!demo)
              }}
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

        {commandOpen && (
          <CommandPanel
            asked={asked}
            entries={entries}
            busy={busy}
            plans={plans}
            onRun={(index) => void run(index)}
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
            onClose={() => setDock(null)}
          />
        )}
        {dock === 'keys' && <KeysPanel scene={scene} onClose={() => setDock(null)} />}

        <nav className="rail" aria-label="面板">
          {RAIL.map(({ tab, label, title, icon: Icon }) => {
            const active = tab === 'internals' ? internals : tab === 'viewport' ? !dock && !internals : dock === tab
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
                  else showDock(tab)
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
