/**
 * The lessons' files as the page has them, and what a person has done with them — kept in the
 * browser, as the tree's open branches are.
 */

import { LESSONS, type Lesson } from './course'
import { readLesson, type LessonText } from './lesson'

// Only the lessons themselves: `NN-name.md`. (The note beside them on how to write one is not a lesson.)
const files = import.meta.glob('../../content/lessons/[0-9][0-9]-*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

/** Every lesson's file there is, by lesson number. A lesson without one is not in it. */
export const lessonTexts: Record<number, LessonText> = Object.fromEntries(
  Object.entries(files).flatMap(([path, source]) => {
    const number = Number(/\/(\d+)-[^/]*\.md$/.exec(path)?.[1])
    // A file for a lesson the course does not have is left out: there is nowhere to show it.
    return Number.isInteger(number) && LESSONS.some((lesson) => lesson.number === number) ? [[number, readLesson(number, source)]] : []
  }),
)

const PROGRESS = 'robosim.lab.progress'
const READING = 'robosim.lab.reading'

/** For each lesson read, the steps of its experiments that are done, each as `experiment:step`. */
export type Progress = Record<string, string[]>

const read = (key: string): unknown => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

/** The steps done, as they were last time; empty the first time. */
export function readProgress(): Progress {
  const kept = read(PROGRESS)
  if (typeof kept !== 'object' || kept === null) return {}
  const out: Progress = {}
  for (const [lesson, steps] of Object.entries(kept)) {
    if (Array.isArray(steps)) out[lesson] = steps.filter((step): step is string => typeof step === 'string')
  }
  return out
}

export function keepProgress(progress: Progress): void {
  try {
    localStorage.setItem(PROGRESS, JSON.stringify(progress))
  } catch {
    // Storage full or forbidden: what is done is kept for as long as the page lives, and that is all.
  }
}

/** The lesson read last, to be opened again; null the first time. */
export function readReading(): number | null {
  const kept = read(READING)
  return typeof kept === 'number' && LESSONS.some((lesson) => lesson.number === kept) ? kept : null
}

export function keepReading(lesson: number | null): void {
  try {
    if (lesson === null) localStorage.removeItem(READING)
    else localStorage.setItem(READING, JSON.stringify(lesson))
  } catch {
    // As above.
  }
}

/** The lesson before and the one after, in the course's order. */
export function around(lesson: Lesson): { before: Lesson | null; after: Lesson | null } {
  const k = LESSONS.indexOf(lesson)
  return { before: LESSONS[k - 1] ?? null, after: LESSONS[k + 1] ?? null }
}
