import { addWeeks, startOfWeek } from 'date-fns'
import { parseDescription } from './checklist'
import type { WeekStart } from './calendar'
import type { Task } from './types'

export const WEEKS = 8

/** The first day of each week shown, oldest first. The last one is this week. */
export function weekStarts(weekStartsOn: WeekStart, now = new Date()): Date[] {
  const current = startOfWeek(now, { weekStartsOn })
  return Array.from({ length: WEEKS }, (_, i) => addWeeks(current, i - WEEKS + 1))
}

/** Sorts finished tasks into those weeks, keeping their order. Anything older is left out. */
export function finishedWeeks<T extends { task: Task; at: string }>(finished: readonly T[], starts: readonly Date[]): T[][] {
  const weeks: T[][] = starts.map(() => [])
  for (const entry of finished) {
    const index = starts.findLastIndex((start) => start <= new Date(entry.at))
    if (index >= 0) weeks[index].push(entry)
  }
  return weeks
}

/** Total time recorded on these completed tasks, not time worked during their finish week. */
export function finishedLoggedTime(entries: readonly { task: Pick<Task, 'description'> }[]): { minutes: number; logged: number } {
  let minutes = 0
  let logged = 0
  for (const { task } of entries) {
    const spent = parseDescription(task.description).spent
    if (spent === undefined) continue
    minutes += spent
    logged++
  }
  return { minutes, logged }
}

const PACE_WEEKS = 4
const FAR_WEEKS = 26

/**
 * How long the open tasks would take at the pace of the last four full weeks, such as "about 3 weeks".
 * `counts` is what each shown week finished, ending with this one, which isn't over and is left out.
 * Null when there is nothing open, or too little finished to call it a pace.
 */
export function timeLeft(open: number, counts: readonly number[]): string | null {
  // Weeks before the first finished task may be before the board existed.
  const first = counts.findIndex((n) => n > 0)
  const full = first < 0 ? [] : counts.slice(first, -1).slice(-PACE_WEEKS)
  const done = full.reduce((sum, n) => sum + n, 0)
  if (open <= 0 || full.length < 2 || done < 3) return null
  const weeks = (open * full.length) / done
  if (weeks > FAR_WEEKS) return 'more than 6 months'
  return weeks <= 1 ? 'about a week' : `about ${Math.ceil(weeks)} weeks`
}
