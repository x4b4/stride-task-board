import { differenceInCalendarDays } from 'date-fns'
import type { Activity, Task } from './types'

export const STUCK_DAYS = 7

const started = (task: Task) => task.status === 'in_progress' || task.status === 'in_review'
const days = (since: string, now: Date) => differenceInCalendarDays(now, new Date(since))

/** Started tasks old enough to be stuck. Only their history is worth reading. */
export const maybeStuck = (tasks: readonly Task[], now = new Date()): Task[] =>
  tasks.filter((t) => started(t) && days(t.created_at, now) >= STUCK_DAYS)

/** How many days a started task has sat in its column, or null if that's under a week. */
export function stuckFor(task: Task, activity: readonly Activity[], now = new Date()): number | null {
  if (!started(task)) return null
  const last = activity
    .filter((a) => a.kind === 'created' || a.kind === 'status_changed')
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .at(-1)
  // It has just moved and the history hasn't caught up, so it isn't stuck.
  if (!last || (last.meta.to ?? last.meta.status) !== task.status) return null
  const stood = days(last.created_at, now)
  return stood >= STUCK_DAYS ? stood : null
}

export const stuckLabel = (stood: number) => (stood < 14 ? `Stuck ${stood} days` : `Stuck ${Math.floor(stood / 7)} weeks`)
