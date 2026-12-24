import type { Status, Task } from './types'

/** Spacing between neighbours. Halving gives ~50 consecutive inserts in the same gap before precision matters. */
export const GAP = 1024

/** Position that puts a task above everything else in its column. */
export function topOf(tasks: Task[], status: Status): number {
  const positions = tasks.filter((t) => t.status === status).map((t) => t.position)
  return positions.length ? Math.min(...positions) - GAP : GAP
}

/** Fractional indexing: a position between two neighbours, so only the moved row is written. */
export function between(before: number | undefined, after: number | undefined): number {
  if (before !== undefined && after !== undefined) return (before + after) / 2
  if (before !== undefined) return before + GAP
  if (after !== undefined) return after - GAP
  return GAP
}


export type ColumnEdge = 'top' | 'bottom'

/** Respect the real column, including tasks hidden by filters. Already at the edge is a no-op. */
export function columnEdgePosition(tasks: Task[], task: Task, edge: ColumnEdge): number | undefined {
  const column = tasks.filter((t) => t.status === task.status).sort((a, b) => a.position - b.position)
  const index = column.findIndex((t) => t.id === task.id)
  if (index < 0) return
  if (edge === 'top') return index === 0 ? undefined : between(undefined, column[0].position)
  return index === column.length - 1 ? undefined : between(column[column.length - 1].position, undefined)
}
