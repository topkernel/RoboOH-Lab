/**
 * The simulation bench (`design §4.5 ①`): pick a scene, watch it, and drive it.
 *
 * The viewport is the Sim Host in an iframe; everything this page shows about the scene comes
 * from what the Sim Host reports (design §4.5: "the UI trusts only this list").
 */

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { SceneMeta } from '../shared/scene'
import { fetchBuilds, type BuildMeta } from './catalog'
import { SimClient } from './simClient'

const KEYS: Record<string, string> = {
  ArrowLeft: '←',
  ArrowRight: '→',
  ArrowUp: '↑',
  ArrowDown: '↓',
  Space: '空格',
}

const keyName = (code: string): string => KEYS[code] ?? code.replace(/^Key/, '')

/** Whether an episode that ended this way finished its task. A time limit is not a finish. */
const finished = (endedBy: string | null): boolean => endedBy !== null && endedBy !== 'time_out'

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

  const open = (build: BuildMeta, next: SceneMeta): void => {
    setChosen({ build, scene: next })
    setDemo(false)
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

  const ended = client.lastEnd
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
          {!client.typed && features.includes('keyboard') && (
            <div className="bench-hint">点击画面，然后用键盘操作</div>
          )}
        </div>
        <div className="bench-bar">
          <button type="button" disabled={!loaded} onClick={() => client.send({ type: 'reset' })}>
            ↺ 重置
          </button>
          {state?.phase === 'paused' ? (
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
                state.phase === 'running' ? '运行中' : '已暂停'
              } · ${state.fps} fps · 实时 ×${state.real_time_factor.toFixed(2)}`
            : '还没有加载场景'}
          {ended &&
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
          </>
        )}
      </aside>
    </div>
  )
}
