import { getDueState } from './dates'
import { estimateOf } from './estimate'
import { focusLengths } from './focusTimer'
import { PRIORITIES, STATUSES, type Task } from './types'

/** Lengths to choose from, in minutes. */
export const FREE_TIME = [30, 60, 120, 240] as const
export const MAX_FREE_TIME = 480

/** A custom budget is a whole number of minutes within one working day. */
export function customFreeTime(text: string): number | undefined {
  if (!/^\d+$/.test(text.trim())) return
  const minutes = Number(text)
  return minutes > 0 && minutes <= MAX_FREE_TIME ? minutes : undefined
}

/** What a task counts for: its own estimate, or one usual focus session when it has none. */
export const minutesFor = (task: Task) => estimateOf(task) ?? focusLengths().first

const URGENCY = { overdue: 0, today: 1, soon: 2, later: 3, done: 3 }
const urgency = (t: Task, now: Date) => (t.due_date ? URGENCY[getDueState(t.due_date, t.status, now)] : 3)

const comparePressure = (a: Task, b: Task, now: Date) => {
  const [x, y] = [urgency(a, now), urgency(b, now)]
  return x - y
    // A date weeks away says nothing about today.
    || (x < 3 ? a.due_date!.localeCompare(b.due_date!) : 0)
    || PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority)
}

const comparePressing = (a: Task, b: Task, now: Date) =>
  comparePressure(a, b, now)
  || STATUSES.indexOf(b.status) - STATUSES.indexOf(a.status)
  || (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999')
  || a.position - b.position

/** Open tasks that can start now, the most pressing first: late, then due soon, then by priority, then what's furthest along. */
export function mostPressing(tasks: readonly Task[], waiting: ReadonlyMap<string, unknown>, now = new Date()): Task[] {
  return tasks
    .filter((t) => t.status !== 'done' && !waiting.has(t.id))
    .sort((a, b) => comparePressing(a, b, now))
}

/**
 * Ready focus choices inherit the strongest urgency of matching tasks that depend on them.
 * Walk prerequisites from the most urgent matching work first; each node needs one visit,
 * including hidden links in a chain and circular waits. Hidden tasks never contribute urgency.
 */
export function focusOrder(tasks: readonly Task[], waiting: ReadonlyMap<string, readonly Task[]>, now = new Date()): { tasks: Task[]; promoted: Set<string> } {
  const open = tasks.filter((t) => t.status !== 'done').sort((a, b) => comparePressure(a, b, now))
  const pressure = new Map<string, Task>()
  for (const source of open) {
    const pending = [source.id]
    while (pending.length > 0) {
      const id = pending.pop()!
      if (pressure.has(id)) continue
      pressure.set(id, source)
      for (const prerequisite of waiting.get(id) ?? []) pending.push(prerequisite.id)
    }
  }
  const ready = open.filter((t) => !waiting.has(t.id))
  const effective = (t: Task) => pressure.get(t.id) ?? t
  ready.sort((a, b) => comparePressure(effective(a), effective(b), now) || comparePressing(a, b, now))
  const promoted = new Set(ready.filter((t) => comparePressure(effective(t), t, now) < 0).map((t) => t.id))
  return { tasks: ready, promoted }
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
