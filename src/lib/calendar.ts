import { addDays, addMonths, eachDayOfInterval, endOfMonth, format, getDay, isSameMonth, startOfMonth, startOfWeek } from 'date-fns'
import { PRIORITIES, type Task } from './types'

export type WeekStart = 0 | 1 | 6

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
