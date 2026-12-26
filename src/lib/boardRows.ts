import { groupPatch } from './listDrop'
import { topOf } from './position'
import type { Status, Task, TaskPatch } from './types'

export const ROWS = { person: 'Person', priority: 'Priority', label: 'Label' } as const
export type Rows = keyof typeof ROWS

/** What moving a task to another box of the board changes, or null when it's already there. */
export function boxPatch(task: Task, by: Rows, from: string, to: { row: string; status: Status }, all: Task[]): TaskPatch | null {
  const across = groupPatch(task, by, from, to.row)
  if (task.status === to.status) return across
  // On its own, a new status is a plain move, which finds its own place.
  return across ? { ...across, status: to.status, position: topOf(all, to.status) } : { status: to.status }
}
