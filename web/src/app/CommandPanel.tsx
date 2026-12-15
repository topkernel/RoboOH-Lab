/**
 * The panel a person tells the robot what to do in. Until a planner makes plans up, a sentence
 * is one of a few plans written beforehand; what the plan does is shown as it happens — what
 * it is about to do, the tool call it sends, and what the simulation answered — and the page
 * says that there is no Agent here yet.
 */

import { useEffect, useRef, useState } from 'react'
import type { ToolResult } from './simClient'
import { Alert, Check, Close, Pencil, Reset, Send, Sparkles, Thought, Wrench } from './icons'

export type Entry =
  | { kind: 'thought'; text: string }
  | { kind: 'call'; name: string; args: Record<string, unknown> }
  | { kind: 'result'; ok: boolean; text: string; tone: 'ok' | 'end' | 'fail' }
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

/** What a tool said of itself, in a line, and how it should read. */
export function describeResult(name: string, result: ToolResult): { text: string; tone: 'ok' | 'end' | 'fail' } {
  const failed = (text: string) => ({ text, tone: 'fail' as const })
  if (!result.call_ok) return failed(`${STOP_REASONS.planning_rejected}：${result.error ?? '原因未说明'}`)
  const feedback = result.feedback
  // `finish` stops nothing: it is the plan's own account of the episode, which the scene's
  // end conditions — not the account — say whether it was true.
  if (name === 'finish') {
    return {
      text: `记下第 ${String(feedback.episode)} 回合的结论（${String(feedback.status)}）：${String(feedback.summary)}`,
      tone: 'ok',
    }
  }
  if (name === 'capture_scene') {
    return { text: `拍下画面：${((feedback.cameras as { name: string }[] | undefined) ?? []).map((c) => c.name).join('、')}`, tone: 'ok' }
  }
  const reason = String(feedback.stop_reason)
  const head = STOP_REASONS[reason] ?? reason
  // A hold asked for steps, not for a place: its budget running out is the call ending as asked.
  if (name === 'hold' && reason === 'requested_step_budget') {
    return { text: `照常走了 ${String(feedback.steps_executed)} 步`, tone: 'ok' }
  }
  if (reason === 'native_end') return { text: `${head}：${String(result.state.terminated_by ?? '—')}`, tone: 'end' }
  const arms = Object.values((feedback.arms ?? {}) as Record<string, Record<string, unknown>>)
  const stalled = reason !== 'pose_reached'
  if (arms.length === 0) return { text: `${head}（${String(feedback.steps_executed ?? 0)} 步）`, tone: stalled ? 'fail' : 'ok' }
  const parts = arms.map((arm) => {
    const where = `${(Number(arm.position_error_m) * 1000).toFixed(1)} 毫米、${((Number(arm.orientation_error_rad) * 180) / Math.PI).toFixed(1)}°`
    const held = arm.held ? `，捏着 ${String(arm.held)}` : ''
    const opening = arm.opening_status === 'holding' ? `，夹爪合在物体上${held}` : held
    return `${where}${opening}`
  })
  return { text: `${head}：${parts.join('；')}`, tone: stalled ? 'fail' : 'ok' }
}

/** What a call asks, in a few words; the whole of it is one click away. */
function callSummary(name: string, args: Record<string, unknown>): string {
  if (name === 'move') {
    const targets = Array.isArray(args.targets) ? (args.targets as { arm?: unknown }[]) : []
    const arms = [...new Set(targets.map((target) => String(target.arm ?? '?')))]
    return `${targets.length} 个目标 · ${arms.join('、')}`
  }
  if (name === 'hold') return `${String(args.steps ?? 1)} 步`
  if (name === 'finish') return String(args.status)
  return ''
}

/** Numbers rounded to what they were written with, so that a pose reads as it was sent. */
const squeeze = (args: Record<string, unknown>): string =>
  JSON.stringify(args, (_key, value: unknown) => (typeof value === 'number' ? Math.round(value * 1000) / 1000 : value))

/**
 * The record of a plan as it runs, from the sentence that asked for it: what it said it was
 * about to do, each tool call, and what the simulation answered. The command panel shows it,
 * and so does the step of a lesson's experiment that ran the instruction (LessonPane).
 */
export function PlanLog({ asked, entries }: { asked: string | null; entries: Entry[] }) {
  return (
    <ol className="command-log">
      {asked && (
        <li className="log-ask">
          <Sparkles />
          <span>{asked}</span>
        </li>
      )}
      {entries.map((entry, k) => {
        if (entry.kind === 'thought') {
          return (
            <li key={k} className="log-thought">
              <Thought />
              <span>{entry.text}</span>
            </li>
          )
        }
        if (entry.kind === 'call') {
          return (
            <li key={k} className="log-call">
              <details>
                <summary>
                  <Wrench />
                  <span className="log-tool">
                    调用 <code>{entry.name}</code>
                  </span>
                  <span className="log-summary">{callSummary(entry.name, entry.args)}</span>
                </summary>
                <pre>{squeeze(entry.args)}</pre>
              </details>
            </li>
          )
        }
        if (entry.kind === 'result') {
          return (
            <li key={k} className={`log-result is-${entry.tone}`}>
              {entry.tone === 'ok' ? <Check /> : <Alert />}
              <span>{entry.text}</span>
            </li>
          )
        }
        return (
          <li key={k} className="log-note">
            <Alert />
            <span>{entry.text}</span>
          </li>
        )
      })}
    </ol>
  )
}

interface Props {
  /** The sentence or chip the entries on show came from; null before any. */
  asked: string | null
  entries: Entry[]
  busy: boolean
  /** What the scene in the viewport can be asked to do. */
  plans: { instruction: string; summary: string }[]
  onRun(index: number): void
  onSubmit(text: string): void
  onClear(): void
  onClose(): void
}

export function CommandPanel({ asked, entries, busy, plans, onRun, onSubmit, onClear, onClose }: Props) {
  // The sentence being typed lives by itself: the panel draws again at every telemetry message.
  const [text, setText] = useState('')
  const body = useRef<HTMLDivElement>(null)
  // The record follows the plan while it runs; where the reader then leaves it stays.
  useEffect(() => {
    if (busy) body.current?.scrollTo({ top: body.current.scrollHeight })
  }, [entries, busy])

  return (
    <aside className="command" aria-label="一句话指挥">
      <header className="panel-head">
        <h2>
          <Sparkles />
          一句话指挥
          <span className="panel-mode" title="一句话对应一份事先写好的计划；还没有会自己想办法的 Agent">
            预置计划 <Pencil />
          </span>
        </h2>
        <div className="panel-tools">
          <button type="button" title="清空记录" aria-label="清空记录" disabled={entries.length === 0 || busy} onClick={onClear}>
            <Reset size={14} />
          </button>
          <button type="button" title="收起面板" aria-label="收起面板" onClick={onClose}>
            <Close />
          </button>
        </div>
      </header>
      <div className="command-body" ref={body}>
        {entries.length === 0 ? (
          <div className="command-empty">
            <h3>想让它做什么？</h3>
            <p className="muted">这里还没有会自己想办法的 Agent。一句话对应一份事先写好的计划，拆成工具调用发给仿真。</p>
            <ul className="command-suggest">
              {plans.map((plan, index) => (
                <li key={plan.instruction}>
                  <button type="button" disabled={busy} onClick={() => onRun(index)} title={plan.summary}>
                    <Sparkles />
                    <span>{plan.instruction}</span>
                  </button>
                </li>
              ))}
              {plans.length === 0 && <li className="muted small">这个场景还没有可以执行的计划。</li>}
            </ul>
          </div>
        ) : (
          <PlanLog asked={asked} entries={entries} />
        )}
      </div>
      <form
        className="command-input"
        onSubmit={(event) => {
          event.preventDefault()
          const sentence = text.trim()
          if (sentence && !busy && plans.length > 0) onSubmit(sentence)
        }}
      >
        <input
          value={text}
          placeholder={plans[0] ? `例如：${plans[0].instruction}` : '这个场景还没有可执行的计划'}
          aria-label="指令"
          disabled={busy || plans.length === 0}
          onChange={(event) => setText(event.target.value)}
        />
        <div className="command-input-row">
          <span className="command-model" title="计划是事先写好的，不经过大模型">
            预置计划
          </span>
          <button type="submit" className="command-send" aria-label="执行" title="执行" disabled={busy || plans.length === 0 || !text.trim()}>
            <Send />
          </button>
        </div>
      </form>
    </aside>
  )
}
