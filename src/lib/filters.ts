import type { Filters, Task } from './types'

export const activeFilterCount = (f: Filters) => f.priorities.length + f.labelIds.length + f.memberIds.length

export const isFiltering = (f: Filters) => f.search.trim() !== '' || activeFilterCount(f) > 0

/** Search matches title or description; within a facet any value matches, across facets all must. */
export function matchesFilters(task: Task, f: Filters): boolean {
  const q = f.search.trim().toLowerCase()
  if (q && !task.title.toLowerCase().includes(q) && !task.description?.toLowerCase().includes(q)) return false
  if (f.priorities.length && !f.priorities.includes(task.priority)) return false
  if (f.labelIds.length && !f.labelIds.some((id) => task.label_ids.includes(id))) return false
  if (f.memberIds.length && !f.memberIds.some((id) => task.assignee_ids.includes(id))) return false
  return true
}
