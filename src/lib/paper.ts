import { format, isSameYear, parseISO } from 'date-fns'
import { STATUSES, type Filters, type Status, type Task } from './types'

/** Tasks to print by column, in board order. Finished ones are left off unless the filter asks for them. */
export function paperSections(tasks: Task[], filters: Pick<Filters, 'statuses'>): { status: Status; tasks: Task[] }[] {
  return STATUSES.filter((s) => s !== 'done' || filters.statuses.includes('done'))
    .map((status) => ({ status, tasks: tasks.filter((t) => t.status === status).sort((a, b) => a.position - b.position) }))
    .filter((section) => section.tasks.length > 0)
}

/** Paper is read later, so it says the day rather than "Tomorrow". */
export const paperDate = (due: string, now = new Date()) => {
  const date = parseISO(due)
  return format(date, isSameYear(date, now) ? 'EEE, MMM d' : 'EEE, MMM d, yyyy')
}
