import { addDays, addMonths, addWeeks, format, isLastDayOfMonth, isWeekend, lastDayOfMonth, parseISO } from 'date-fns'
import { parseDescription, serializeDescription } from './checklist'
import type { NewTask, Repeat, Task } from './types'

export const repeatLabel = (repeat: Repeat) => `Every ${repeat}`

/** The next date after today. One that's already late skips the dates it missed. */
export function nextDue(due: string | null, repeat: Repeat, now = new Date()): string {
  const today = format(now, 'yyyy-MM-dd')
  const start = parseISO(due ?? today)
  let next = start
  for (let n = 1; ; n++) {
    if (repeat === 'month') {
      // Counted from the start, so the 30th stays the 30th after February. The last day stays the last.
      next = addMonths(start, n)
      if (isLastDayOfMonth(start)) next = lastDayOfMonth(next)
    } else if (repeat === 'week' || repeat === '2 weeks') next = addWeeks(next, repeat === 'week' ? 1 : 2)
    else {
      next = addDays(next, 1)
      while (repeat === 'weekday' && isWeekend(next)) next = addDays(next, 1)
    }
    const iso = format(next, 'yyyy-MM-dd')
    if (iso > today && iso > (due ?? '')) return iso
  }
}

/** The task to add when a repeating one is finished: the same, with a new date and nothing ticked. */
export function nextTask(task: Task, repeat: Repeat, now = new Date()): NewTask {
  const { prose, items, estimate } = parseDescription(task.description)
  return {
    title: task.title,
    description: serializeDescription(prose, items.map((i) => ({ ...i, done: false })), repeat, undefined, estimate),
    status: 'todo',
    priority: task.priority,
    due_date: nextDue(task.due_date, repeat, now),
    assignee_ids: task.assignee_ids,
    label_ids: task.label_ids,
  }
}

/** The same description, repeating or not. */
export function withRepeat(description: string | null, repeat: Repeat | undefined): string | null {
  const { prose, items, waitsOn, estimate } = parseDescription(description)
  return serializeDescription(prose, items, repeat, waitsOn, estimate)
}
