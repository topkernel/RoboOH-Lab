/**
 * The panel that docks beside the rail, one aspect of what goes on under the viewport at a
 * time: the loop a control step runs, the scene or lesson or thing still to come selected in
 * the tree, and the keys. Every number is what the Sim Host last reported.
 */

import type { ReactNode } from 'react'
import type { EpisodeEnd, LoadedInfo, OwnPolicy, SimState } from '../shared/protocol'
import type { SceneMeta } from '../shared/scene'
import { Contract, hasContract, physicsOf } from './Contract'
import { LESSONS, paradigmName, STANDING, type Lesson, type TreeSelection } from './course'
import { Book, Close } from './icons'

export type DockTab = 'flow' | 'scene' | 'keys'

export const DOCK_TITLE: Record<DockTab, string> = { flow: '链路', scene: '场景', keys: '按键' }

/** What the build was warned while building the scene, as the bundle kept them: `where: text`. */
const buildNotes = (source: Record<string, unknown>): string[] =>
  Array.isArray(source.notes) ? source.notes.filter((note): note is string => typeof note === 'string') : []
const text = (value: unknown): string => (typeof value === 'string' || typeof value === 'number' ? String(value) : '')

function Frame({ tab, onClose, children }: { tab: DockTab; onClose(): void; children: ReactNode }) {
  return (
    <aside className="dock" aria-label={DOCK_TITLE[tab]}>
      <header className="panel-head">
        <h2>{DOCK_TITLE[tab]}</h2>
        <div className="panel-tools">
          <button type="button" title="关闭面板" aria-label="关闭面板" onClick={onClose}>
            <Close />
          </button>
        </div>
      </header>
      <div className="dock-body">{children}</div>
    </aside>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="dock-section">
      <h3>{title}</h3>
      {children}
    </section>
  )
}

// ── the loop ───────────────────────────────────────────────────────────────────────────────

interface FlowProps {
  scene: SceneMeta | null
  loaded: LoadedInfo | null
  state: SimState | null
  ended: EpisodeEnd | null
  onInternals(): void
  onClose(): void
}

const step = (name: string, value: string, detail: string) => (
  <>
    <li className="flow-node">
      <i>{name}</i>
      <div>
        <b>{value}</b>
        <span>{detail}</span>
      </div>
    </li>
    <li className="flow-link" aria-hidden="true" />
  </>
)

export function FlowPanel({ scene, loaded, state, ended, onInternals, onClose }: FlowProps) {
  const driven = loaded?.policy_role === 'policy'
  // What the Lab calls the policy that is loaded; a person's own model as it was picked.
  const policy = loaded?.policy_file
    ? `本地 · ${loaded.policy_file.name}`
    : (scene?.policies.find((candidate) => candidate.id === loaded?.policy_id)?.name ?? null)
  // How far physics moves in a control step, when the scene's build said: four 0.005 s steps here.
  const physics = loaded ? physicsOf(loaded.contract) : null
  const stepping = physics
    ? physics.substeps !== undefined
      ? `${text(physics.substeps)} 步 × ${text(physics.timestep)} 秒`
      : `${text(physics.timestep)} 秒`
    : null
  return (
    <Frame tab="flow" onClose={onClose}>
      <p className="muted small">每一个控制步（{loaded?.control_hz ?? '—'} 分之一秒）都走一遍下面五步。</p>
      <ol className="flow">
        {step('场景', scene?.name ?? '—', '机器人和它所在的世界')}
        {step('观测', `${loaded?.obs_dim ?? '—'} 维`, '策略在这一步看到的数字')}
        {step('策略', driven ? (policy ?? loaded?.policy_name ?? '已加载') : '没有策略', driven ? '把观测变成动作' : '机器人只受物理约束，和你的按键')}
        {step('动作', `${loaded?.act_dim ?? '—'} 维`, '策略的回答，或你按出来的指令')}
        <li className="flow-node">
          <i>物理</i>
          <div>
            <b>{stepping ?? `${loaded?.control_hz ?? '—'} Hz`}</b>
            <span>{stepping ? '每一拍里物理往前走的' : '物理往前走一步'}</span>
          </div>
        </li>
      </ol>
      <p className="flow-back muted small">↺ 再判定终止条件：都不成立就回到「观测」。</p>

      {loaded?.policy_file && <OwnModel file={loaded.policy_file} />}

      <Section title="终止条件">
        {scene && Object.keys(scene.terminations).length > 0 ? (
          <ul className="terms">
            {Object.entries(scene.terminations).map(([name, label]) => (
              <li key={name} className={state?.active_terminations.includes(name) ? 'is-on' : ''}>
                <i className="dot" aria-hidden="true" />
                <span>{label}</span>
                <code>{name}</code>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted small">这个场景没有终止条件。</p>
        )}
      </Section>

      <Section title="此刻的读数">
        <dl className="readouts">
          <div>
            <dt>回合</dt>
            <dd>{state?.episode ?? '—'}</dd>
          </div>
          <div>
            <dt>步数</dt>
            <dd>{state?.episode_steps ?? '—'}</dd>
          </div>
          <div>
            <dt>回合时间</dt>
            <dd>{state ? state.episode_time.toFixed(2) : '—'}</dd>
            <small>s</small>
          </div>
          <div>
            <dt>帧率</dt>
            <dd>{state?.fps ?? '—'}</dd>
            <small>fps</small>
          </div>
          <div>
            <dt>实时</dt>
            <dd>{state ? `×${state.real_time_factor.toFixed(2)}` : '—'}</dd>
          </div>
          <div>
            <dt>上一回合</dt>
            <dd className="is-text">{ended ? (ended.label ?? ended.terminated_by ?? '—') : '—'}</dd>
          </div>
        </dl>
      </Section>

      <Section title="再往里看">
        <p className="muted small">
          每一步的观测向量、动作向量、指令的值，机械臂每个关节的目标与实际，还有正在运行的代码——都在「看内部」里。
        </p>
        <button type="button" className="btn" onClick={onInternals}>
          打开看内部
        </button>
      </Section>
    </Frame>
  )
}

// ── the scene, a lesson, a thing to come ───────────────────────────────────────────────────

/** A person's own model in the policy slot, as the Sim Host read it off the file. */
function OwnModel({ file }: { file: OwnPolicy }) {
  return (
    <Section title="跑的是你自己的模型">
      <dl className="readouts">
        <div>
          <dt>文件</dt>
          <dd className="is-text">{file.name}</dd>
        </div>
        <div>
          <dt>大小</dt>
          <dd>{Math.round(file.size / 1024)}</dd>
          <small>KB</small>
        </div>
        <div>
          <dt>换下了</dt>
          <dd className="is-text">{file.replaces ?? '—'}</dd>
        </div>
      </dl>
      <p className="small">这个文件声明的是：</p>
      <ul className="plain">
        {file.signature.inputs.map((line, index) => (
          <li key={`${index}:${line}`}>输入 {line}</li>
        ))}
        {file.signature.outputs.map((line, index) => (
          <li key={`${index}:${line}`}>输出 {line}</li>
        ))}
      </ul>
      {file.open && <p className="muted small">它有一维没有写死，所以那一维到底多长，要等它跑起来才知道。</p>}
      <p className="muted small">
        换掉的只是网络本身：观测怎么组成、动作怎么变成力、回合多长，都是场景包里这个策略位自带的。文件只留在这个页面的内存里，没有上传。
      </p>
    </Section>
  )
}

interface DetailProps {
  selection: TreeSelection | null
  /** Whether the scene the selection names is the one in the viewport. */
  isShown: boolean
  /** The person's own model running in that scene, when the selection is of it and one is. */
  own: OwnPolicy | null
  /** The description files that scene runs on that a person changed, when the selection is of it; null else. */
  edits: string[] | null
  onOpen(selection: TreeSelection): void
  onSelectLesson(lesson: Lesson | undefined): void
  /** Open the lesson's text beside the viewport. */
  onReadLesson(lesson: Lesson): void
  onClose(): void
}

export function DetailPanel({ selection, isShown, own, edits, onOpen, onSelectLesson, onReadLesson, onClose }: DetailProps) {
  const sceneRef = selection?.kind === 'scene' ? selection.ref : null
  const scene = sceneRef?.scene ?? null
  const lesson = selection?.kind === 'lesson' ? selection.lesson : null
  const planned = selection?.kind === 'planned' ? selection.item : null
  const notes = scene ? buildNotes(scene.source) : []
  return (
    <Frame tab="scene" onClose={onClose}>
      {scene && (
        <>
          <h2 className="dock-title">{scene.name}</h2>
          <div className="tags">
            <span className="tag">{scene.category}</span>
            {scene.robot && <span className="tag">{scene.robot}</span>}
            {scene.license && <span className="tag">{scene.license}</span>}
          </div>
          <p>{scene.description}</p>
          {scene.classification && (
            <Section title="属于">
              <div className="tags">
                {scene.classification.lessons.map((number) => (
                  <button
                    key={number}
                    type="button"
                    className="tag is-link"
                    onClick={() => onSelectLesson(LESSONS[number - 1])}
                  >
                    第 {number} 讲
                  </button>
                ))}
                {scene.classification.paradigms.map((id) => (
                  <span key={id} className="tag">
                    {paradigmName(id)}
                  </span>
                ))}
                <span className="tag">{scene.classification.body.name}</span>
              </div>
            </Section>
          )}
          <Section title="每个回合从哪里开始">
            <p>{scene.reset?.summary ?? '—'}</p>
            {scene.reset?.note && <p className="muted small">{scene.reset.note}</p>}
          </Section>
          <Section title="怎样算完成">
            <ul className="plain">
              {Object.entries(scene.terminations).map(([name, label]) => (
                <li key={name}>{label}</li>
              ))}
            </ul>
          </Section>
          {own && (
            <p className="muted small">
              视口里现在跑的是你自己的模型「{own.name}」，放在场景自带策略的位置上。下面写的是那些自带的策略，现在跑的不是它们。
            </p>
          )}
          {edits && edits.length > 0 && (
            <Section title="描述文件改过了">
              <p>视口里的场景在按你改过的描述文件运行：</p>
              <ul className="plain">
                {edits.map((name) => (
                  <li key={name}>{name}</li>
                ))}
              </ul>
              <p className="muted small">
                这个面板里的说明读的是发布时的文件，和视口里正在跑的可能对不上。要接着改，或者改回去：打开「看内部」（视口里按
                I），进「场景文件」。
              </p>
            </Section>
          )}
          {scene.policies.filter(hasContract).map((policy) => (
            <Section key={policy.id} title={`策略 · ${policy.name}`}>
              <Contract policy={policy} />
            </Section>
          ))}
          {notes.length > 0 && (
            <Section title="构建时的提醒">
              <p className="muted small">
                这个场景是用 mjswan 的 Builder 从任务构建出来的。构建时 Builder 说过下面这些话，原样留在这里，点开看；场景最终按什么物理设置推进，见上面策略一栏的「回合与物理」。
              </p>
              <ul className="plain build-notes">
                {notes.map((note, index) => {
                  const cut = note.indexOf(': ')
                  return (
                    <li key={`${index}:${note}`}>
                      <details>
                        <summary>{cut < 0 ? '构建' : note.slice(0, cut)}</summary>
                        <pre>{cut < 0 ? note : note.slice(cut + 2)}</pre>
                      </details>
                    </li>
                  )
                })}
              </ul>
            </Section>
          )}
          {scene.simplifications.length > 0 && (
            <Section title="省略了什么">
              <ul className="plain">
                {scene.simplifications.map((line, index) => (
                  <li key={`${index}:${line}`}>{line}</li>
                ))}
              </ul>
            </Section>
          )}
          {!isShown && (
            <button
              type="button"
              className="btn btn-run"
              onClick={() => sceneRef && onOpen({ kind: 'scene', ref: sceneRef })}
            >
              在视口里打开
            </button>
          )}
        </>
      )}
      {lesson && (
        <>
          <span className="eyebrow">第 {lesson.number} 讲</span>
          <h2 className="dock-title">{lesson.title}</h2>
          <div className="tags">
            {lesson.benches.map((bench) => (
              <span key={bench} className="tag">
                {bench}
              </span>
            ))}
          </div>
          <Section title="在 Lab 里要能做的事">
            <p>{lesson.inLab}</p>
            <button type="button" className="btn btn-run" onClick={() => onReadLesson(lesson)}>
              <Book /> 读讲义
            </button>
          </Section>
          <Section title="Lab 现状">
            <p>{STANDING[lesson.standing]}</p>
            <p className="muted small">还缺：{lesson.missing}</p>
          </Section>
        </>
      )}
      {planned && (
        <>
          <span className="eyebrow">还没接入</span>
          <h2 className="dock-title">{planned.name}</h2>
          <p>{planned.about}</p>
          <Section title="属于">
            <div className="tags">
              {planned.paradigms.map((id) => (
                <span key={id} className="tag">
                  {paradigmName(id)}
                </span>
              ))}
              <span className="tag">{planned.body.name}</span>
            </div>
          </Section>
          <Section title="现状">
            <p>{planned.standing}</p>
          </Section>
        </>
      )}
      {!scene && !lesson && !planned && <p className="muted">在左边的树里选一个场景、一讲，或者一项还没接入的东西。</p>}
    </Frame>
  )
}

// ── the keys ───────────────────────────────────────────────────────────────────────────────

const KEYS: Record<string, string> = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Space: '空格' }
const keyName = (code: string): string => KEYS[code] ?? code.replace(/^Key/, '')

export function KeysPanel({ scene, onClose }: { scene: SceneMeta | null; onClose(): void }) {
  return (
    <Frame tab="keys" onClose={onClose}>
      <p className="muted small">要先点一下画面，按键才生效；画面失去焦点时，按着的键会自动松开。</p>
      {scene && scene.controls.length > 0 ? (
        <ul className="keys">
          {scene.controls.map((control) => (
            <li key={`${control.key}:${control.label}`}>
              <kbd>{keyName(control.key)}</kbd>
              <span>{control.label}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">这个场景没有绑定按键。</p>
      )}
      <Section title="松手与暂停不是一回事">
        <p className="small">松开按键只是不再发这条指令，物理照常往前走；「暂停」才会把物理冻住。</p>
      </Section>
      <Section title="快捷键">
        <ul className="keys">
          <li>
            <kbd>I</kbd>
            <span>打开或收起「看内部」</span>
          </li>
          <li>
            <kbd>R</kbd>
            <span>回合停在最后一帧时，开始下一回合</span>
          </li>
        </ul>
      </Section>
    </Frame>
  )
}
