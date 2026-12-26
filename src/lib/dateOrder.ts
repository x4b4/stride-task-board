import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns'
import { waitingTasks } from './waiting'
import type { Task } from './types'

/** The last due of the tasks this one waits on, if this one is due before it. The same day is fine. */
export function dueBefore(task: Pick<Task, 'due_date'>, on: readonly Task[] = []): Task | undefined {
  const { due_date } = task
  if (!due_date) return undefined
  return on.filter((t) => t.due_date && t.due_date > due_date).sort((a, b) => b.due_date!.localeCompare(a.due_date!))[0]
}

/**
 * New dates for a task and the ones after it, so none is due before what it waits on. Dates only move later, and
 * tasks pushed along keep their gap where they can. `from` is the task's date before it was moved.
 */
export function datesInOrder(id: string, tasks: readonly Task[], from?: string | null): Map<string, string> {
  const waiting = waitingTasks(tasks)
  const due = new Map(tasks.map((t) => [t.id, t.due_date]))
  const moved = new Map<string, string>()
  const start = tasks.find((t) => t.id === id)
  if (!start?.due_date) return moved
  const last = dueBefore(start, waiting.get(id))?.due_date
  const gap = last ? differenceInCalendarDays(parseISO(last), parseISO(start.due_date)) : from ? differenceInCalendarDays(parseISO(start.due_date), parseISO(from)) : 0
  const move = (task: string, to: string) => (moved.set(task, to), due.set(task, to))
  if (last) move(id, last)
  const queue = [id]
  for (const at of queue) {
    const after = due.get(at)!
    for (const [next, on] of waiting) {
      const now = due.get(next)
      if (!now || now >= after || !on.some((t) => t.id === at)) continue
      // Only the first move keeps the gap, so tasks waiting on each other can't chase forever.
      const kept = gap > 0 && next !== id && !moved.has(next) ? format(addDays(parseISO(now), gap), 'yyyy-MM-dd') : after
      // A task pushed by one prerequisite still needs to follow every other dated prerequisite.
      const earliest = on.reduce((latest, t) => {
        const date = due.get(t.id)
        return date && date > latest ? date : latest
      }, after)
      move(next, kept > earliest ? kept : earliest)
      queue.push(next)
    }
  }
  return moved
}
