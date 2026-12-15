/**
 * The sidebar's tree: the course by module and lesson, then the same scenes by paradigm, by
 * body, by model and by category. A row with scenes under it opens; a lesson says how far the
 * lab has got with it; a thing still to come says so and cannot be opened.
 */

import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { firstOpen, growTree, keyOf, LESSONS, openable, plannedCount, type SceneRef, type TreeNode, type TreeIcon, type TreeSelection } from './course'
import { Bolt, Book, Chevron, Cube, Layers, Robot, Stack } from './icons'

interface Row {
  /**
   * Unique among the rows drawn: where in the tree this row is. A scene hangs under every
   * branch that lists it, so its own id is not unique here.
   */
  key: string
  /** What the row is: what a branch is opened under, and what a scene is selected by. */
  id: string
  depth: number
  label: string
  icon: TreeIcon | 'lesson'
  /** A lesson's number, shown in place of an icon. */
  number?: number
  /** A word at the row's right end. */
  tag?: string
  /** The whole of a label that may be cut short. */
  title?: string
  dot: 'full' | 'part' | 'empty' | 'current'
  /** A scene not yet in the lab, or a lesson without one: drawn faint. */
  faint?: boolean
  expandable: boolean
  open: boolean
  selection?: TreeSelection
}

const ICON: Record<TreeIcon, () => ReactNode> = {
  course: Book,
  module: Stack,
  lesson: Book,
  paradigm: Bolt,
  body: Robot,
  robot: Robot,
  model: Layers,
  scene: Cube,
}

/**
 * The rows to draw: a closed branch's rows are left out until it is opened. A scene's key
 * carries the branch it hangs under, because several list the same scene: given one key for
 * them all, React takes the copies for one row and, at each re-render, duplicates a few and
 * drops a few.
 */
function flatten(nodes: TreeNode[], depth: number, open: Set<string>, current: string | null, out: Row[], path = ''): void {
  for (const node of nodes) {
    const id = keyOf(node)
    // A branch and a lesson are each in the tree once.
    const key = node.kind === 'branch' || node.kind === 'lesson' ? id : `${path}/${id}`
    if (node.kind === 'scene') {
      out.push({
        key,
        id,
        depth,
        label: node.ref.scene.name,
        title: node.ref.scene.name,
        icon: 'scene',
        tag: node.ref.scene.category,
        dot: id === current ? 'current' : 'full',
        expandable: false,
        open: false,
        selection: { kind: 'scene', ref: node.ref },
      })
    } else if (node.kind === 'planned') {
      out.push({
        key,
        id,
        depth,
        label: node.item.name,
        title: node.item.name,
        icon: 'robot',
        tag: '待做',
        dot: 'empty',
        faint: true,
        expandable: false,
        open: false,
        selection: { kind: 'planned', item: node.item },
      })
    } else if (node.kind === 'lesson') {
      const isOpen = open.has(id)
      out.push({
        key,
        id,
        depth,
        label: node.lesson.title,
        title: `第 ${node.lesson.number} 讲 ${node.lesson.title}`,
        icon: 'lesson',
        number: node.lesson.number,
        dot: node.lesson.standing === 'done' ? 'full' : node.lesson.standing === 'partly' ? 'part' : 'empty',
        expandable: node.children.length > 0,
        open: isOpen,
        selection: { kind: 'lesson', lesson: node.lesson },
      })
      if (isOpen) flatten(node.children, depth + 1, open, current, out, key)
    } else {
      const isOpen = open.has(id)
      out.push({
        key,
        id,
        depth,
        label: node.label,
        title: node.note ? `${node.label}：${node.note}` : node.label,
        icon: node.icon,
        tag:
          node.id === 'course'
            ? `${LESSONS.length} 讲`
            : node.id.startsWith('module:')
              ? undefined
              : openable(node) > 0
                ? String(openable(node))
                : plannedCount(node) > 0
                  ? '待做'
                  : undefined,
        dot: openable(node) > 0 ? 'full' : plannedCount(node) > 0 ? 'part' : 'empty',
        expandable: node.children.length > 0,
        open: isOpen,
      })
      if (isOpen) flatten(node.children, depth + 1, open, current, out, key)
    }
  }
}

const OPEN_KEY = 'robosim.lab.tree'

/** The branches left as they were last time, if they were; null the first time. */
function readOpen(): string[] | null {
  try {
    const kept = JSON.parse(localStorage.getItem(OPEN_KEY) ?? 'null')
    return Array.isArray(kept) ? kept.filter((id): id is string => typeof id === 'string') : null
  } catch {
    return null
  }
}

interface Props {
  refs: SceneRef[]
  /** The scene in the viewport, by row id. */
  current: string | null
  /** The row selected last. */
  selected: string | null
  onSelect(selection: TreeSelection): void
}

export function CourseTree({ refs, current, selected, onSelect }: Props) {
  // Null until a branch is toggled: before that the tree is as its nodes say to open it.
  const [toggled, setToggled] = useState<string[] | null>(readOpen)
  const tree = useMemo(() => growTree(refs), [refs])
  const open = useMemo(
    () => new Set(toggled ?? firstOpen(tree)),
    [toggled, tree],
  )
  const rows = useMemo(() => {
    const out: Row[] = []
    flatten(tree, 0, open, current, out)
    return out
  }, [tree, open, current])

  useEffect(() => {
    if (toggled === null) return
    try {
      localStorage.setItem(OPEN_KEY, JSON.stringify(toggled))
    } catch {
      // Storage full or forbidden: the tree opens as it did last frame, and that is all.
    }
  }, [toggled])

  const toggle = (id: string): void => {
    setToggled((kept) => {
      const next = new Set(kept ?? firstOpen(tree))
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return [...next]
    })
  }

  return (
    <ul className="tree" role="tree">
      {rows.map((row) => {
        const isSelected = row.id === selected
        const Icon = row.icon === 'lesson' ? null : ICON[row.icon]
        return (
          <li
            key={row.key}
            role="treeitem"
            aria-level={row.depth + 1}
            aria-expanded={row.expandable ? row.open : undefined}
            aria-selected={isSelected || undefined}
          >
            <div
              className={`tree-row${isSelected ? ' is-selected' : ''}${row.faint ? ' is-faint' : ''}`}
              style={{ '--depth': row.depth } as CSSProperties}
              tabIndex={0}
              onClick={() => (row.selection ? onSelect(row.selection) : row.expandable && toggle(row.id))}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' && (event.key !== ' ' || !row.expandable)) return
                event.preventDefault()
                if (event.key === ' ' && row.expandable) toggle(row.id)
                else if (row.selection) onSelect(row.selection)
                else if (row.expandable) toggle(row.id)
              }}
            >
              <button
                type="button"
                className="tree-chevron"
                tabIndex={-1}
                aria-label={row.open ? `收起「${row.label}」` : `展开「${row.label}」`}
                disabled={!row.expandable}
                onClick={(event) => {
                  event.stopPropagation()
                  toggle(row.id)
                }}
              >
                {row.expandable && <Chevron open={row.open} />}
              </button>
              <span className="tree-icon" aria-hidden="true">
                {row.number !== undefined ? <i className="tree-number">{row.number}</i> : Icon && <Icon />}
              </span>
              <span className="tree-label" title={row.title}>
                {row.label}
              </span>
              {row.tag && <span className="tree-tag">{row.tag}</span>}
              <i className={`tree-dot is-${row.dot}`} aria-hidden="true" />
            </div>
          </li>
        )
      })}
    </ul>
  )
}
