import { addDays, format, isWeekend } from 'date-fns'
import { UNASSIGNED, type Task } from './types'
import { minutesFor } from './whatNow'

/** Hours of work a day to choose from, in minutes. */
export const DAY_LENGTHS = [120, 240, 360, 480] as const

/**
 * A weekday for each of these tasks, in the order given, without filling anyone's day past `perDay` minutes.
 * Work that already has a date counts first, and nothing lands before a task it waits on.
 * After noon it starts with the next day.
 */
export function planDates(planning: readonly Task[], all: readonly Task[], waiting: ReadonlyMap<string, Task[]>, perDay: number, now = new Date()): Map<string, string> {
  const today = format(now, 'yyyy-MM-dd')
  const busy = new Map<string, number>() // by day and person
  const people = (t: Task) => (t.assignee_ids.length ? t.assignee_ids : [UNASSIGNED])
  const book = (t: Task, day: string) => people(t).forEach((p) => busy.set(`${day} ${p}`, (busy.get(`${day} ${p}`) ?? 0) + minutesFor(t)))
  // What's late still has to be done, so it takes up today.
  for (const t of all) if (t.due_date && t.status !== 'done') book(t, t.due_date < today ? today : t.due_date)

  const first = now.getHours() < 12 ? now : addDays(now, 1)
  const ids = new Set(planning.map((t) => t.id))
  const planned = new Map<string, string>()
  const seen = new Set<string>()
  const place = (t: Task) => {
    if (seen.has(t.id)) return
    seen.add(t.id)
    const before = waiting.get(t.id) ?? []
    before.filter((b) => ids.has(b.id)).forEach(place)
    const from = before.reduce((latest, b) => {
      const date = planned.get(b.id) ?? b.due_date ?? ''
      return date > latest ? date : latest
    }, '')
    for (let date = first; ; date = addDays(date, 1)) {
      const day = format(date, 'yyyy-MM-dd')
      if (day < from || isWeekend(date)) continue
      // A task longer than a day's work gets a day with nothing else in it.
      if (!people(t).every((p) => { const has = busy.get(`${day} ${p}`) ?? 0; return has === 0 || has + minutesFor(t) <= perDay })) continue
      planned.set(t.id, day)
      book(t, day)
      return
    }
  }
  planning.forEach(place)
  return planned
}
