import { addDays, addMonths, eachDayOfInterval, endOfMonth, format, getDay, isSameMonth, isSameYear, startOfMonth, startOfWeek } from 'date-fns'
import { estimateOf } from './estimate'
import { PRIORITIES, type Task } from './types'

export type WeekStart = 0 | 1 | 6

export type CalendarSpan = 'month' | 'week'

export interface CalendarDay {
  iso: string // YYYY-MM-DD, the same shape as a task's due date
  date: Date
  inMonth: boolean
}

/** The first day of the week where the viewer lives: 0 is Sunday. Browsers that can't say get Sunday. */
export function localWeekStart(locale: string): WeekStart {
  try {
    const l = new Intl.Locale(locale) as Intl.Locale & { getWeekInfo?: () => { firstDay: number }; weekInfo?: { firstDay: number } }
    const first = (l.getWeekInfo?.() ?? l.weekInfo)?.firstDay
    return first === 1 || first === 6 ? first : 0
  } catch {
    return 0
  }
}

/** Every week that touches a month, padded with the days around it so each has seven. */
export function monthWeeks(month: Date, weekStartsOn: WeekStart = 0): CalendarDay[][] {
  const start = startOfWeek(startOfMonth(month), { weekStartsOn })
  const last = endOfMonth(month)
  const lead = (getDay(last) - weekStartsOn + 7) % 7
  const days = eachDayOfInterval({ start, end: addDays(last, 6 - lead) }).map((date) => ({
    iso: format(date, 'yyyy-MM-dd'),
    date,
    inMonth: isSameMonth(date, month),
  }))
  return Array.from({ length: days.length / 7 }, (_, i) => days.slice(i * 7, i * 7 + 7))
}

/** The seven days of the week a date falls in. */
export function weekOf(date: Date, weekStartsOn: WeekStart = 0): CalendarDay[] {
  const start = startOfWeek(date, { weekStartsOn })
  return Array.from({ length: 7 }, (_, i) => addDays(start, i)).map((d) => ({ iso: format(d, 'yyyy-MM-dd'), date: d, inMonth: true }))
}

/** Such as "June 7 – 13, 2026", naming the second month or year only when it changes. */
export function weekLabel(week: CalendarDay[]): string {
  const [from, to] = [week[0].date, week[6].date]
  if (!isSameYear(from, to)) return `${format(from, 'MMM d, yyyy')} – ${format(to, 'MMM d, yyyy')}`
  return isSameMonth(from, to) ? `${format(from, 'MMMM d')} – ${format(to, 'd, yyyy')}` : `${format(from, 'MMM d')} – ${format(to, 'MMM d, yyyy')}`
}

/** Where the calendar goes when it changes to showing weeks: this week if it's in view, or the month's first. */
export const weekWithin = (month: Date, today: Date) => (isSameMonth(month, today) ? today : startOfMonth(month))

export const shiftMonth = (month: Date, by: number) => addMonths(startOfMonth(month), by)

const byPriority = (a: Task, b: Task) => PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority) || a.position - b.position

/** Unfinished tasks that still need a day, higher priority first. */
export const undatedTasks = (tasks: Task[]) => tasks.filter((t) => !t.due_date && t.status !== 'done').sort(byPriority)

/** Tasks by due date. Within a day, unfinished work comes first, then higher priority, then board order. */
export function tasksByDay(tasks: Task[]): Map<string, Task[]> {
  const days = new Map<string, Task[]>()
  for (const t of tasks) if (t.due_date) days.set(t.due_date, [...(days.get(t.due_date) ?? []), t])
  const done = (t: Task) => Number(t.status === 'done')
  for (const list of days.values()) list.sort((a, b) => done(a) - done(b) || byPriority(a, b))
  return days
}

/** Known time still due on a day. Don't count finished work or turn missing estimates into zero work. */
export function dayWorkload(tasks: readonly Pick<Task, 'status' | 'description'>[]): { minutes: number; estimated: number; unestimated: number } {
  let minutes = 0
  let estimated = 0
  let unestimated = 0
  for (const task of tasks) {
    if (task.status === 'done') continue
    const estimate = estimateOf(task)
    if (estimate === undefined) unestimated++
    else {
      minutes += estimate
      estimated++
    }
  }
  return { minutes, estimated, unestimated }
}
