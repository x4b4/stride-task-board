import { estimateOf } from './estimate'
import { PRIORITIES, type Task } from './types'

export const SORTS = { board: 'Board order', due: 'Due date', priority: 'Priority', shortest: 'Shortest first', newest: 'Newest first', oldest: 'Oldest first', title: 'Title A–Z' } as const
export type Sort = keyof typeof SORTS

/** Ties, and tasks with no due date or time needed (which go last), fall back to board order. */
export function sortTasks(tasks: Task[], sort: Sort): Task[] {
  const byBoard = (a: Task, b: Task) => a.position - b.position
  const byTitle = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })
  const compare: Record<Sort, (a: Task, b: Task) => number> = {
    board: () => 0,
    due: (a, b) => (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999'),
    priority: (a, b) => PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority),
    shortest: (a, b) => (estimateOf(a) ?? 1e9) - (estimateOf(b) ?? 1e9),
    newest: (a, b) => b.created_at.localeCompare(a.created_at),
    oldest: (a, b) => a.created_at.localeCompare(b.created_at),
    title: (a, b) => byTitle.compare(a.title, b.title),
  }
  return [...tasks].sort((a, b) => compare[sort](a, b) || byBoard(a, b))
}
