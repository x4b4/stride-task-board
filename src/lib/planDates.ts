import { addDays, format, isWeekend } from 'date-fns'
import { parseCalendarDate } from './calendar'
import { UNASSIGNED, type Task } from './types'
import { minutesFor } from './whatNow'

/** Hours of work a day to choose from, in minutes. */
export const DAY_LENGTHS = [120, 240, 360, 480] as const

/** The earliest date offered by the planner (unchanged after noon). */
export const earliestPlanDate = (now = new Date()) => format(now.getHours() < 12 ? now : addDays(now, 1), 'yyyy-MM-dd')

export function planStartDate(value: string, now = new Date()): Date | null {
  const date = parseCalendarDate(value)
  return date && value >= earliestPlanDate(now) ? date : null
}

/**
 * A weekday for each plannable task, in the order given, without filling anyone's day past `perDay` minutes.
 * Work that already has a date counts first, and nothing lands before a task it waits on.
 * Incomplete dependency chains and loops stay undated. After noon it starts with the next day.
 */
export function planDates(planning: readonly Task[], all: readonly Task[], waiting: ReadonlyMap<string, Task[]>, perDay: number, now = new Date(), startOn?: string): Map<string, string> {
  const today = format(now, 'yyyy-MM-dd')
  const busy = new Map<string, number>() // by day and person
  const people = (t: Task) => (t.assignee_ids.length ? t.assignee_ids : [UNASSIGNED])
  const book = (t: Task, day: string) => people(t).forEach((p) => busy.set(`${day} ${p}`, (busy.get(`${day} ${p}`) ?? 0) + minutesFor(t)))
  // What's late still has to be done, so it takes up today.
  for (const t of all) if (t.due_date && t.status !== 'done') book(t, t.due_date < today ? today : t.due_date)

  const first = startOn === undefined ? now.getHours() < 12 ? now : addDays(now, 1) : planStartDate(startOn, now)
  if (!first) return new Map()
  const ids = new Set(planning.map((t) => t.id))
  const planned = new Map<string, string>()
  const visiting = new Set<string>()
  // Latest date required by this task and its prerequisites, or null if the chain can't be planned.
  const dates = new Map<string, string | null>()
  const place = (t: Task): string | null => {
    const previous = dates.get(t.id)
    if (previous !== undefined) return previous
    if (visiting.has(t.id) || (!ids.has(t.id) && !t.due_date)) return null
    visiting.add(t.id)
    const before = (waiting.get(t.id) ?? []).map(place)
    visiting.delete(t.id)
    if (before.includes(null)) {
      dates.set(t.id, null)
      return null
    }
    const from = before.reduce<string>((latest, date) => date && date > latest ? date : latest, t.due_date ?? '')
    // Dates already set by the user are never changed. Their own dependencies still matter.
    if (!ids.has(t.id)) {
      dates.set(t.id, from)
      return from
    }
    for (let date = first; ; date = addDays(date, 1)) {
      // Task dates have four-digit years; do not generate an unrepresentable date.
      if (date.getFullYear() > 9999) {
        dates.set(t.id, null)
        return null
      }
      const day = format(date, 'yyyy-MM-dd')
      if (day < from || isWeekend(date)) continue
      // A task longer than a day's work gets a day with nothing else in it.
      if (!people(t).every((p) => { const has = busy.get(`${day} ${p}`) ?? 0; return has === 0 || has + minutesFor(t) <= perDay })) continue
      planned.set(t.id, day)
      dates.set(t.id, day)
      book(t, day)
      return day
    }
  }
  planning.forEach(place)
  return planned
}
