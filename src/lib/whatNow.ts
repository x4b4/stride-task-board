import { getDueState } from './dates'
import { estimateOf } from './estimate'
import { focusLengths } from './focusTimer'
import { PRIORITIES, STATUSES, type Task } from './types'

/** Lengths to choose from, in minutes. */
export const FREE_TIME = [30, 60, 120, 240] as const

/** What a task counts for: its own estimate, or one usual focus session when it has none. */
export const minutesFor = (task: Task) => estimateOf(task) ?? focusLengths().first

const URGENCY = { overdue: 0, today: 1, soon: 2, later: 3, done: 3 }
const urgency = (t: Task, now: Date) => (t.due_date ? URGENCY[getDueState(t.due_date, t.status, now)] : 3)

/** Open tasks that can start now, the most pressing first: late, then due soon, then by priority, then what's furthest along. */
export function mostPressing(tasks: readonly Task[], waiting: ReadonlyMap<string, unknown>, now = new Date()): Task[] {
  return tasks
    .filter((t) => t.status !== 'done' && !waiting.has(t.id))
    .sort((a, b) => {
      const [x, y] = [urgency(a, now), urgency(b, now)]
      return x - y
        // A date weeks away says nothing about today.
        || (x < 3 ? a.due_date!.localeCompare(b.due_date!) : 0)
        || PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority)
        || STATUSES.indexOf(b.status) - STATUSES.indexOf(a.status)
        || (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999')
        || a.position - b.position
    })
}

/** Goes down the list and takes what still fits. A long task is passed over, not cut short. */
export function whatFits(tasks: readonly Task[], minutes: number): Task[] {
  let left = minutes
  return tasks.filter((t) => {
    const needs = minutesFor(t)
    if (needs > left) return false
    left -= needs
    return true
  })
}
