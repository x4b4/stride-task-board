import { differenceInCalendarDays, parseISO } from 'date-fns'
import { getDueState } from './dates'
import type { Task } from './types'

const isOverdue = (t: Task, now: Date) => !!t.due_date && getDueState(t.due_date, t.status, now) === 'overdue'

/** Overdue tasks, the longest overdue first. */
export const overdueTasks = (tasks: readonly Task[], now = new Date()): Task[] =>
  tasks.filter((t) => isOverdue(t, now)).sort((a, b) => a.due_date!.localeCompare(b.due_date!) || a.position - b.position)

/** Which of the tasks someone started with still need a decision, in the same order. */
export function stillToDecide(ids: readonly string[], skipped: readonly string[], tasks: readonly Task[], now = new Date()): Task[] {
  const byId = new Map(tasks.map((t) => [t.id, t]))
  return ids.flatMap((id) => {
    const task = byId.get(id)
    return task && !skipped.includes(id) && isOverdue(task, now) ? [task] : []
  })
}

export function lateLabel(due: string, now = new Date()): string {
  const late = differenceInCalendarDays(now, parseISO(due))
  return late === 1 ? '1 day late' : `${late} days late`
}
