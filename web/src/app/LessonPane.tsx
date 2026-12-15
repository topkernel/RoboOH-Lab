/**
 * The reading pane: one lesson's 讲义 beside the viewport, and the experiment the lesson ends
 * in. The text is the lesson's file as written; the experiment is a list of steps, each with a
 * button that does a thing in the bench, and a line that says what the Sim Host reported once
 * the step counts — or what it is still waiting for.
 */

import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { PlanLog, type Entry } from './CommandPanel'
import { MODULES, STANDING, type Lesson } from './course'
import { Book, Check, Close } from './icons'
import { byHand, doLabels, inline, met, observed, unmet, waiting, type Facts, type Lab, type LessonText, type Names, type Paper, type Step } from './lesson'
import { around, lessonTexts } from './lessons'

/** A link in the lesson that names a lesson or a scene of this lab: `robosim:lesson/3`, `robosim:scene/arm101_fold`. */
function follow(event: MouseEvent<HTMLElement>, onLesson: (number: number) => void, onScene: (id: string) => void): void {
  const anchor = (event.target as Element).closest('a')
  const href = anchor?.getAttribute('href') ?? ''
  if (!href.startsWith('robosim:')) return
  event.preventDefault()
  const [kind, id] = href.slice('robosim:'.length).split('/')
  if (kind === 'lesson' && /^\d+$/.test(id ?? '')) onLesson(Number(id))
  else if (kind === 'scene' && id) onScene(id)
}

function PaperCard({ paper }: { paper: Paper }) {
  const url = paper.arxiv ? `https://arxiv.org/abs/${paper.arxiv}` : paper.link
  const by = [paper.who, paper.when, paper.arxiv ? `arXiv ${paper.arxiv}` : null].filter(Boolean).join(' · ')
  return (
    <aside className="paper" aria-label={`${paper.what ?? '论文'}：${paper.title}`}>
      <span className="paper-kind">{paper.what ?? '论文'}</span>
      {url ? (
        <a className="paper-title" href={url} target="_blank" rel="noopener noreferrer">
          {paper.title}
        </a>
      ) : (
        <span className="paper-title">{paper.title}</span>
      )}
      {by && <p className="paper-by">{by}</p>}
      {paper.says && <p className="paper-says">{paper.says}</p>}
    </aside>
  )
}

interface ExperimentProps {
  lab: Lab
  /** The steps of this experiment that are done, by their place in it. */
  done: number[]
  facts: Facts
  busy: boolean
  names: Names
  /** Why the bench cannot do what a step's button says; null where it can. */
  cannot(step: Step): string | null
  /** The record of the instruction a step's button ran, under that step. */
  log: { step: number; asked: string | null; entries: Entry[] } | null
  onDo(index: number, step: Step): void
  onDone(index: number, done: boolean): void
  onRestart(): void
}

function Experiment({ lab, done, facts, busy, names, cannot, log, onDo, onDone, onRestart }: ExperimentProps) {
  const doneSet = useMemo(() => new Set(done.filter((k) => k < lab.steps.length)), [done, lab])
  const current = lab.steps.findIndex((_step, k) => !doneSet.has(k))
  // What the Sim Host said when the step that is current became it: a step that waits for an
  // episode to end does not take one that had already ended. Set during the render in which the
  // step changes, so that what is drawn and what is checked read the same moment.
  const [began, setBegan] = useState<{ step: number; facts: Facts }>({ step: current, facts })
  if (began.step !== current) setBegan({ step: current, facts })
  const since = began.facts

  useEffect(() => {
    const step = lab.steps[current]
    // A step done by hand is not the Sim Host's to settle. Nor is one settled while an
    // instruction still runs: its episode may have ended, but its last calls are not answered
    // yet, and the next step begins with what has come in only once all of it has.
    if (step?.expect && !byHand(step) && !busy && met(step.expect, facts, since)) onDone(current, true)
    // `onDone` acts on what this found; it is not what makes this look.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facts, current, since, lab, busy])

  // The record under a step follows its newest line while the plan runs.
  const record = useRef<HTMLDivElement>(null)
  const lines = log?.entries.length ?? 0
  useEffect(() => {
    if (log && busy) record.current?.scrollTo({ top: record.current.scrollHeight })
  }, [lines, busy])

  // A step that becomes current is brought into view — but not when the lesson is first shown.
  const list = useRef<HTMLOListElement>(null)
  const was = useRef(current)
  useEffect(() => {
    if (was.current === current) return
    was.current = current
    list.current?.children[current]?.scrollIntoView({ block: 'nearest' })
  }, [current])

  return (
    <section className="lab" aria-label="在线实验">
      <header className="lab-head">
        <h3>{lab.title ?? '在线实验'}</h3>
        <span className="lab-progress">
          实验 {doneSet.size} / {lab.steps.length} 步
        </span>
      </header>
      <ol className="lab-steps" ref={list}>
        {lab.steps.map((step, k) => {
          const isDone = doneSet.has(k)
          const isCurrent = k === current
          const hand = byHand(step)
          const lacks = step.expect && isCurrent && !isDone ? unmet(step.expect, facts, since) : []
          const labels = step.do ? doLabels(step.do, names) : []
          const why = step.do ? cannot(step) : null
          return (
            <li key={k} className={`lab-step${isDone ? ' is-done' : ''}${isCurrent ? ' is-current' : ''}`} aria-current={isCurrent ? 'step' : undefined}>
              <i className="lab-mark" aria-hidden="true">
                {isDone ? <Check /> : k + 1}
              </i>
              <div className="lab-text" dangerouslySetInnerHTML={{ __html: inline(step.text) }} />
              {labels.length > 0 && (
                <button type="button" className="btn lab-do" disabled={busy || why !== null} title={why ?? labels.join('，')} onClick={() => onDo(k, step)}>
                  {labels.join('，')}
                </button>
              )}
              {log?.step === k && (
                <div className="lab-log" ref={record}>
                  <PlanLog asked={log.asked} entries={log.entries} />
                </div>
              )}
              {isDone && !hand && (
                <p className="lab-said is-ok">
                  <Check size={13} /> {observed(step.expect ?? {}, facts, names).join('；')}
                </p>
              )}
              {!isDone && lacks.length > 0 && <p className="lab-said is-waiting">还差：{waiting(step.expect ?? {}, lacks, names).join('；')}</p>}
              {hand &&
                (isDone ? (
                  <button type="button" className="lab-undo" onClick={() => onDone(k, false)}>
                    撤销
                  </button>
                ) : (
                  <button type="button" className="btn lab-hand" onClick={() => onDone(k, true)}>
                    做完了
                  </button>
                ))}
            </li>
          )
        })}
      </ol>
      {current < 0 && (
        <p className="lab-finished" role="status">
          <Check size={14} /> 实验做完了。
          <button type="button" className="lab-undo" onClick={onRestart}>
            从头再做一遍
          </button>
        </p>
      )}
    </section>
  )
}

interface Props {
  lesson: Lesson
  /** The lesson's file; null where none is written. */
  text: LessonText | null
  /** The steps done, each as `which experiment of the lesson : place of the step in it`. */
  done: string[]
  facts: Facts
  busy: boolean
  names: Names
  cannot(step: Step): string | null
  /** The record of the instruction a step's button ran: which experiment of the lesson, which step. */
  log: { lab: number; step: number; asked: string | null; entries: Entry[] } | null
  onDo(lab: number, index: number, step: Step): void
  onDone(lab: number, index: number, done: boolean): void
  onRestart(lab: number): void
  onLesson(number: number): void
  onScene(id: string): void
  onClose(): void
}

export function LessonPane({ lesson, text, done, facts, busy, names, cannot, log, onDo, onDone, onRestart, onLesson, onScene, onClose }: Props) {
  const body = useRef<HTMLDivElement>(null)
  const article = useRef<HTMLElement>(null)
  // A lesson is opened at its beginning.
  useEffect(() => {
    body.current?.scrollTo({ top: 0 })
  }, [lesson.number])

  const { before, after } = around(lesson)
  // An experiment is known by its place among the lesson's experiments, not among all its
  // parts: a paper card added above it does not take what was done away.
  const which = (k: number): number => (text?.parts.slice(0, k).filter((part) => part.kind === 'lab').length ?? 0)
  const stepsDone = (lab: number): number[] => done.filter((key) => key.startsWith(`${lab}:`)).map((key) => Number(key.slice(lab.toString().length + 1)))
  return (
    <aside className="lesson-pane" aria-label="讲义">
      <header className="panel-head">
        <h2>
          <Book />
          讲义
          <span className="panel-mode">第 {lesson.number} 讲</span>
        </h2>
        <div className="panel-tools">
          <button type="button" title="关闭讲义" aria-label="关闭讲义" onClick={onClose}>
            <Close />
          </button>
        </div>
      </header>
      <div className="lesson-body" ref={body} onClick={(event) => follow(event, onLesson, onScene)}>
        <span className="eyebrow">{MODULES.find((module) => module.lessons.includes(lesson))?.name}</span>
        <h1 className="lesson-title">{lesson.title}</h1>
        {text && (
          <p className="lesson-meta">
            <span>{text.time}</span>
            {text.outcome && <span>本讲成果：{text.outcome}</span>}
          </p>
        )}
        {text && text.problems.length > 0 && (
          <ul className="lesson-problems">
            {text.problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        )}
        {text && text.contents.length > 1 && (
          <nav className="lesson-toc" aria-label="本讲内容">
            <ol>
              {text.contents.map((title, k) => (
                <li key={`${k}:${title}`}>
                  <button
                    type="button"
                    title={title}
                    onClick={() => article.current?.querySelectorAll('h2')[k]?.scrollIntoView({ block: 'start', behavior: 'smooth' })}
                  >
                    {title}
                  </button>
                </li>
              ))}
            </ol>
          </nav>
        )}
        {text ? (
          <article className="lesson-article" ref={article}>
            {text.parts.map((part, k) => {
              if (part.kind === 'text') return <div key={k} dangerouslySetInnerHTML={{ __html: part.html }} />
              if (part.kind === 'paper') return <PaperCard key={k} paper={part.paper} />
              if (part.kind === 'problem') return <p key={k} className="lesson-problem">{part.text}</p>
              return <Experiment key={k} lab={part.lab} done={stepsDone(which(k))} facts={facts} busy={busy} names={names} cannot={cannot} log={log?.lab === which(k) ? log : null} onDo={(index, step) => onDo(which(k), index, step)} onDone={(index, isDone) => onDone(which(k), index, isDone)} onRestart={() => onRestart(which(k))} />
            })}
          </article>
        ) : (
          <div className="lesson-unwritten">
            <p>这一讲的讲义还没有写。</p>
            <p className="muted">在 Lab 里要能做的事：{lesson.inLab}</p>
            <p className="muted">Lab 现状：{STANDING[lesson.standing]}还缺：{lesson.missing}</p>
          </div>
        )}
        <nav className="lesson-turn" aria-label="前后讲">
          {before ? (
            <button type="button" className="btn" title={before.title} onClick={() => onLesson(before.number)}>
              ← 第 {before.number} 讲
            </button>
          ) : (
            <span />
          )}
          {after && (
            <button type="button" className="btn" title={after.title} onClick={() => onLesson(after.number)}>
              第 {after.number} 讲{lessonTexts[after.number] ? '' : '（讲义还在写）'} →
            </button>
          )}
        </nav>
      </div>
    </aside>
  )
}
