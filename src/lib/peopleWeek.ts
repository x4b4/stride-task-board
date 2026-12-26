import { groupPatch } from './listDrop'
import { UNASSIGNED, type Task, type TaskPatch } from './types'

/** More work than this in a day, in minutes, is shown as too much. */
export const FULL_DAY = 480

/** A box in the calendar's rows of people. */
export interface PersonDay {
  person: string
  due: string
}

/**
 * What dragging a task to a person's day changes, or null when it's already there. The new person takes the
 * place of the one it came from. A task with no date comes from no row, so it keeps whoever already has it.
 */
export function personDayPatch(task: Task, from: string | undefined, to: PersonDay): TaskPatch | null {
  const has = from ?? (task.assignee_ids.includes(to.person) ? to.person : task.assignee_ids[0] ?? UNASSIGNED)
  const who = groupPatch(task, 'person', has, to.person)
  const patch = { ...who, ...(task.due_date !== to.due && { due_date: to.due }) }
  return Object.keys(patch).length > 0 ? patch : null
}
