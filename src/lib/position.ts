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
