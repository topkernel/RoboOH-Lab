/**
 * The simulation bench (`design §4.5 ①`): pick a scene, watch it, drive it, and — until there is
 * a planner that makes plans up — give it one of a few instructions and watch the tool calls
 * that carry it out.
 *
 * The viewport is the Sim Host in an iframe; everything this page shows about the scene comes
 * from what the Sim Host reports (design §4.5: "the UI trusts only this list").
 */

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { SceneMeta } from '../shared/scene'
import { fetchBuilds, type BuildMeta } from './catalog'
import { presets, type Preset } from './presets'
import { SimClient, type ToolResult } from './simClient'

/** One line of the command timeline. */
type Entry =
  | { kind: 'thought'; text: string }
  | { kind: 'call'; name: string; arguments: string }
  | { kind: 'result'; ok: boolean; text: string }
  | { kind: 'note'; text: string }

const STOP_REASONS: Record<string, string> = {
  pose_reached: '到位',
  stalled: '停滞：手到不了那里',
  requested_step_budget: '步数用完，还没到',
  call_timeout: '等待超时',
  paused: '仿真已暂停',
  aborted: '中止',
  native_end: '回合在这里结束',
  planning_rejected: '没有执行',
}

const KEYS: Record<string, string> = {
  ArrowLeft: '←',
  ArrowRight: '→',
  ArrowUp: '↑',
  ArrowDown: '↓',
  Space: '空格',
}

const keyName = (code: string): string => KEYS[code] ?? code.replace(/^Key/, '')

/** What a tool said of itself, in a line. */
function describe(name: string, result: ToolResult): string {
  if (!result.call_ok) return `${STOP_REASONS.planning_rejected}：${result.error ?? '原因未说明'}`
  const feedback = result.feedback
  // `finish` stops nothing: it is the plan's own account of the episode, which the scene's
  // end conditions — not the account — say whether it was true.
  if (name === 'finish') {
    return `记下第 ${String(feedback.episode)} 回合的结论（${String(feedback.status)}）：${String(feedback.summary)}`
  }
  if (name === 'capture_scene') return `拍下画面：${(feedback.cameras as { name: string }[] ?? []).map((c) => c.name).join('、')}`
  const reason = String(feedback.stop_reason)
  const head = STOP_REASONS[reason] ?? reason
  // A hold asked for steps, not for a place: its budget running out is the call ending as asked.
  if (name === 'hold' && reason === 'requested_step_budget') return `照常走了 ${String(feedback.steps_executed)} 步`
  if (reason === 'native_end') return `${head}：${String(result.state.terminated_by ?? '—')}`
  const arms = Object.values((feedback.arms ?? {}) as Record<string, Record<string, unknown>>)
  if (arms.length === 0) return `${head}（${String(feedback.steps_executed ?? 0)} 步）`
  const parts = arms.map((arm) => {
    const where = `${(Number(arm.position_error_m) * 1000).toFixed(1)} 毫米、${(
      (Number(arm.orientation_error_rad) * 180) /
      Math.PI
    ).toFixed(1)}°`
    const held = arm.held ? `，捏着 ${String(arm.held)}` : ''
    const opening = arm.opening_status === 'holding' ? `，夹爪合在物体上${held}` : held
    return `${where}${opening}`
  })
  return `${head}：${parts.join('；')}`
}

/** Whether an episode that ended this way finished its task. A time limit is not a finish. */
const finished = (endedBy: string | null): boolean => endedBy !== null && endedBy !== 'time_out'

const squeeze = (args: Record<string, unknown> | undefined): string =>
  JSON.stringify(args ?? {}, (_key, value: unknown) =>
    typeof value === 'number' ? Math.round(value * 1000) / 1000 : value,
  )

export function SimBench() {
  const [client] = useState(() => new SimClient())
  useSyncExternalStore(
    (changed) => client.subscribe(changed),
    () => client.revision,
  )
  const [builds, setBuilds] = useState<BuildMeta[] | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [chosen, setChosen] = useState<{ build: BuildMeta; scene: SceneMeta } | null>(null)
  const [demo, setDemo] = useState(false)
  const [entries, setEntries] = useState<Entry[]>([])
  const [busy, setBusy] = useState(false)
  const [instruction, setInstruction] = useState('')
  // The timeline follows the plan while it runs; where the reader then leaves it stays.
  const timeline = useRef<HTMLOListElement>(null)
  useEffect(() => {
    if (busy) timeline.current?.scrollTo({ top: timeline.current.scrollHeight })
  }, [entries, busy])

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

  const loaded = client.loaded
  const state = client.state
  const features = loaded?.features ?? []
  const scene = chosen?.scene ?? null
  const plans = useMemo(() => presets.filter((plan) => scene && plan.scenes.includes(scene.id)), [scene])

  const open = (build: BuildMeta, next: SceneMeta): void => {
    setChosen({ build, scene: next })
    setDemo(false)
    setEntries([])
    client.load({ build_id: build.id, project_id: next.project_id, scene_id: next.id })
  }

  // The first scene is asked for once the Sim Host says it is ready — once, whatever StrictMode
  // does with effects in development.
  const asked = useRef<string | null>(null)
  useEffect(() => {
    if (!client.ready || !chosen || loaded || asked.current === chosen.scene.id) return
    asked.current = chosen.scene.id
    open(chosen.build, chosen.scene)
    // `open` acts on the client and the state setters, neither of which changes.
  }, [client.ready, chosen, loaded])

  const run = async (plan: Preset): Promise<void> => {
    setBusy(true)
    setEntries([])
    client.send({ type: 'reset' })
    await new Promise((done) => setTimeout(done, 400))
    // A plan needs the simulation running; a person may have left it paused.
    if (client.state?.phase === 'paused') client.send({ type: 'play' })
    await new Promise((done) => setTimeout(done, 200))
    try {
      await plan.run({
        call: async (name, args) => {
          setEntries((list) => [...list, { kind: 'call', name, arguments: squeeze(args) }])
          const result = await client.call(name, args)
          setEntries((list) => [...list, { kind: 'result', ok: result.call_ok, text: describe(name, result) }])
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
    const plan = plans.find((candidate) => wanted.includes(candidate.instruction.replace(/\s/g, '')))
    if (!plan) {
      setEntries([{ kind: 'note', text: `这一句我还没有对应的计划。现在能做的：「${plans.map((p) => p.instruction).join('」「')}」。` }])
      return
    }
    void run(plan)
  }

  const ended = client.lastEnd
  // The episode on screen has ended and is held on its last frame until the next one is asked for.
  const held = state?.frozen_by ?? null
  const heldLabel = held ? (scene?.terminations[held] ?? held) : ''
  const internals = client.internalsOpen
  const policy = scene?.policies ?? []

  return (
    <div className={`bench${internals ? ' bench--wide' : ''}`}>
      <aside className="bench-library">
        <h2>场景库</h2>
        {failure && <p className="bench-failure">{failure}</p>}
        {builds === null && !failure && <p className="bench-muted">正在读取场景…</p>}
        {builds?.flatMap((build) =>
          build.scenes.map((option) => (
            <button
              key={`${build.id}:${option.id}`}
              type="button"
              className={`bench-scene${option.id === scene?.id ? ' is-chosen' : ''}`}
              onClick={() => open(build, option)}
            >
              <span className="bench-scene-name">{option.name}</span>
              <span className="bench-tags">
                <span className="bench-tag">{option.category}</span>
                <span className="bench-muted">{option.robot}</span>
              </span>
            </button>
          )),
        )}
        {scene && (
          <section className="bench-about">
            <p>{scene.description}</p>
            <h3>怎样算完成</h3>
            <ul>
              {Object.entries(scene.terminations).map(([name, label]) => (
                <li key={name}>{label}</li>
              ))}
            </ul>
            <h3>省略了什么</h3>
            <ul>
              {scene.simplifications.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </section>
        )}
      </aside>

      <main className="bench-stage">
        <div className="bench-viewport" ref={viewport.ref}>
          {held ? (
            <div className="bench-end">
              <strong>
                {finished(held) ? '任务完成' : '回合结束'} — {heldLabel}
              </strong>
              <span>画面停在最后一帧：打开「看内部」能看个究竟，准备好了就点「下一回合」。</span>
            </div>
          ) : (
            !client.typed &&
            features.includes('keyboard') && <div className="bench-hint">点击画面，然后用键盘操作</div>
          )}
        </div>
        <div className="bench-bar">
          <button type="button" disabled={!loaded} onClick={() => client.send({ type: 'reset' })}>
            ↺ 重置
          </button>
          {held ? (
            <button type="button" className="is-next" onClick={() => client.send({ type: 'reset' })}>
              ▶ 下一回合
            </button>
          ) : state?.phase === 'paused' ? (
            <button type="button" disabled={!loaded} onClick={() => client.send({ type: 'play' })}>
              ▷ 继续
            </button>
          ) : (
            <button type="button" disabled={!loaded} onClick={() => client.send({ type: 'pause' })}>
              ⏸ 暂停
            </button>
          )}
          {features.includes('push') && (
            <button type="button" onClick={() => client.send({ type: 'push' })}>
              {scene?.push?.label ?? '推一下'}
            </button>
          )}
          {features.includes('demo') && (
            <button
              type="button"
              className={demo ? 'is-on' : ''}
              onClick={() => {
                client.send({ type: 'demo', enabled: !demo })
                setDemo(!demo)
              }}
            >
              演示：{demo ? '开' : '关'}
            </button>
          )}
          {policy.length > 1 && (
            <label>
              策略
              <select
                value={loaded?.policy_id ?? ''}
                onChange={(event) =>
                  chosen &&
                  client.load({
                    build_id: chosen.build.id,
                    project_id: chosen.scene.project_id,
                    scene_id: chosen.scene.id,
                    policy_id: event.target.value,
                  })
                }
              >
                {policy.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button
            type="button"
            className={internals ? 'is-on' : ''}
            onClick={() => client.internals(!internals)}
          >
            看内部
          </button>
          <span className="bench-muted">
            后端：{client.backend ? '已连接' : '未连接（内置场景不需要后端）'}
          </span>
        </div>
        {client.error && (
          <p className="bench-failure">
            {client.error.reason}
            {client.error.fix ? ` 修法：${client.error.fix}` : ''}
          </p>
        )}
        <ol className="bench-flow">
          <li>场景 {scene ? scene.name : '—'}</li>
          <li>观测 {loaded?.obs_dim ?? '—'} 维</li>
          <li>{loaded?.policy_role === 'policy' ? `策略 ${loaded.policy_name}` : '没有策略'}</li>
          <li>动作 {loaded?.act_dim ?? '—'} 维</li>
          <li>物理 {loaded?.control_hz ?? '—'} Hz ↺</li>
        </ol>
        <p className="bench-status">
          {state
            ? `第 ${state.episode} 回合 · 第 ${state.episode_steps} 步 · ${state.episode_time.toFixed(2)} 秒 · ${
                held
                  ? `停在最后一帧 — ${heldLabel}`
                  : state.phase === 'running'
                    ? '运行中'
                    : '已暂停'
              } · ${state.fps} fps · 实时 ×${state.real_time_factor.toFixed(2)}`
            : '还没有加载场景'}
          {ended &&
            !held &&
            `　上一回合：${finished(ended.terminated_by) ? '任务完成' : '回合结束'} — ${
              ended.label ?? ended.terminated_by ?? ''
            }（${ended.duration_s.toFixed(1)} 秒）`}
        </p>
      </main>

      <aside className="bench-panel">
        <h2>怎么操作</h2>
        {scene && (
          <>
            <h3>自己操作</h3>
            <ul className="bench-keys">
              {scene.controls.map((control) => (
                <li key={`${control.key}:${control.label}`}>
                  <kbd>{keyName(control.key)}</kbd> {control.label}
                </li>
              ))}
            </ul>
            <h3>用一句话指挥</h3>
            <p className="bench-muted">
              这里还没有会自己想办法的 Agent：一句话对应一份事先写好的计划，拆成工具调用发给仿真。
            </p>
            <form
              className="bench-command"
              onSubmit={(event) => {
                event.preventDefault()
                if (!busy && instruction.trim()) submit(instruction.trim())
              }}
            >
              <input
                value={instruction}
                placeholder={`例如：${plans[0]?.instruction ?? '……'}`}
                onChange={(event) => setInstruction(event.target.value)}
                aria-label="指令"
              />
              <button type="submit" disabled={busy || plans.length === 0}>
                {busy ? '执行中…' : '执行'}
              </button>
            </form>
            <div className="bench-chips">
              {plans.map((plan) => (
                <button key={plan.instruction} type="button" disabled={busy} title={plan.summary} onClick={() => void run(plan)}>
                  {plan.instruction}
                </button>
              ))}
            </div>
            <ol ref={timeline} className="bench-timeline" aria-label="决策时间线" aria-live="polite">
              {entries.map((entry, k) => (
                <li key={k} className={`is-${entry.kind}${'ok' in entry && !entry.ok ? ' is-failed' : ''}`}>
                  {entry.kind === 'call'
                    ? `调用 ${entry.name} ${entry.arguments}`
                    : entry.kind === 'result'
                      ? `反馈 ${entry.text}`
                      : entry.text}
                </li>
              ))}
            </ol>
          </>
        )}
      </aside>
    </div>
  )
}
