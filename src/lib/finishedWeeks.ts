import { addWeeks, format, isValid, startOfWeek } from 'date-fns'
import { parseDescription } from './checklist'
import { loggedTime } from './estimate'
import type { WeekStart } from './calendar'
import type { FinishedDate } from './statusUpdate'
import { csvRows } from './taskCsv'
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
  return loggedTime(entries.map(({ task }) => task))
}

export type FinishedEntry = { task: Task } & FinishedDate

/** Recheck the exact shown rows against the latest matching task cache. A changed
 * task needs refreshed finish history before it can belong to this report. */
export function currentFinishedReport(entries: readonly FinishedEntry[], current: readonly Task[]): FinishedEntry[] | null {
  const byId = new Map(current.map((task) => [task.id, task]))
  const report: FinishedEntry[] = []
  for (const entry of entries) {
    const task = byId.get(entry.task.id)
    if (!task || task.status !== 'done' || task.updated_at !== entry.task.updated_at
      || task.title !== entry.task.title || task.description !== entry.task.description) return null
    report.push({ ...entry, task })
  }
  return report
}

/** A compact report on these completed tasks, not a timesheet or a board backup.
 * Unknown finish dates and unrecorded times stay blank; notes and IDs stay out. */
export function finishedReportCsv(entries: readonly FinishedEntry[]): string {
  return '\uFEFF' + csvRows([
    ['Title', 'Finished date', 'Estimated minutes', 'Logged minutes (task total)'],
    ...entries.map(({ task, at, recorded }) => {
      const date = new Date(at)
      const { estimate, spent } = parseDescription(task.description)
      return [
        task.title,
        recorded && isValid(date) ? format(date, 'yyyy-MM-dd') : '',
        estimate === undefined ? '' : String(estimate),
        spent === undefined ? '' : String(spent),
      ]
    }),
  ])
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
