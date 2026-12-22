import { PRIORITIES, type Task } from './types'

export const SORTS = { board: 'Board order', due: 'Due date', priority: 'Priority', newest: 'Newest first' } as const
export type Sort = keyof typeof SORTS

/** Ties, and tasks with no due date (which go last), fall back to board order. */
export function sortTasks(tasks: Task[], sort: Sort): Task[] {
  const byBoard = (a: Task, b: Task) => a.position - b.position
  const compare: Record<Sort, (a: Task, b: Task) => number> = {
    board: () => 0,
    due: (a, b) => (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999'),
    priority: (a, b) => PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority),
    newest: (a, b) => b.created_at.localeCompare(a.created_at),
  }
  return [...tasks].sort((a, b) => compare[sort](a, b) || byBoard(a, b))
}
