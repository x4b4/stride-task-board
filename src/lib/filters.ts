import { parseDescription } from './checklist'
import { matchesTaskSearch } from './taskSearch'
import { getDueState } from './dates'
import { timeFilterOf } from './estimate'
import { dueGroup } from './group'
import { UNASSIGNED, UNLABELLED, type DueFilter, type Filters, type Task } from './types'

export const activeFilterCount = (f: Filters) =>
  f.statuses.length + f.availability.length + f.checklist.length + f.time.length + f.logged.length + f.due.length + f.priorities.length + f.labelIds.length + f.memberIds.length

export const isFiltering = (f: Filters) => f.search.trim() !== '' || activeFilterCount(f) > 0

/** Add the value if it's missing, remove it if it's there. */
export const toggleIn = <T>(list: T[], value: T): T[] =>
  list.includes(value) ? list.filter((x) => x !== value) : [...list, value]

/** Finished tasks are never "overdue" or "due soon". */
export function matchesDue(task: Pick<Task, 'due_date' | 'status'>, due: DueFilter, now = new Date()): boolean {
  if (!task.due_date) return due === 'none'
  if (due === 'today' || due === 'week') return dueGroup(task, now) === due
  const state = getDueState(task.due_date, task.status, now)
  if (due === 'overdue') return state === 'overdue'
  if (due === 'soon') return state === 'today' || state === 'soon'
  return false
}

/** Search matches title or description; within a facet any value matches, across facets all must. */
export function matchesFilters(task: Task, f: Filters, waiting: ReadonlyMap<string, unknown>, stuck?: ReadonlyMap<string, unknown>): boolean {
  if (!matchesTaskSearch(task, f.search)) return false
  if (f.statuses.length && !f.statuses.includes(task.status)) return false
  // Availability is about unfinished work, using dependencies from the whole board.
  if (f.availability.length && (task.status === 'done' ||
      !(f.availability.includes(waiting.has(task.id) ? 'waiting' : 'ready') || (f.availability.includes('stuck') && stuck?.has(task.id))))) return false
  // A checklist can be unfinished even on a completed task. Keep the two facets independent.
  if (f.checklist.length) {
    const { items } = parseDescription(task.description)
    const state = items.length === 0 ? 'none' : items.every((item) => item.done) ? 'complete' : 'open'
    if (!f.checklist.includes(state)) return false
  }
  if (f.time.length && !f.time.includes(timeFilterOf(task))) return false
  if (f.logged.length && !f.logged.includes(parseDescription(task.description).spent === undefined ? 'unlogged' : 'logged')) return false
  if (f.due.length && !f.due.some((d) => matchesDue(task, d))) return false
  if (f.priorities.length && !f.priorities.includes(task.priority)) return false
  if (f.labelIds.length && !f.labelIds.some((id) => id === UNLABELLED ? task.label_ids.length === 0 : task.label_ids.includes(id))) return false
  if (
    f.memberIds.length &&
    !f.memberIds.some((id) => (id === UNASSIGNED ? task.assignee_ids.length === 0 : task.assignee_ids.includes(id)))
  )
    return false
  return true
}
