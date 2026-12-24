import { addWeeks, startOfWeek } from 'date-fns'
import type { WeekStart } from './calendar'
import type { Task } from './types'

export const WEEKS = 8

/** The first day of each week shown, oldest first. The last one is this week. */
export function weekStarts(weekStartsOn: WeekStart, now = new Date()): Date[] {
  const current = startOfWeek(now, { weekStartsOn })
  return Array.from({ length: WEEKS }, (_, i) => addWeeks(current, i - WEEKS + 1))
}

/** Sorts finished tasks into those weeks, keeping their order. Anything older is left out. */
export function finishedWeeks(finished: readonly { task: Task; at: string }[], starts: readonly Date[]): Task[][] {
  const weeks: Task[][] = starts.map(() => [])
  for (const { task, at } of finished) {
    const index = starts.findLastIndex((start) => start <= new Date(at))
    if (index >= 0) weeks[index].push(task)
  }
  return weeks
}
