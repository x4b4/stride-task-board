import { matchesFilters } from './filters'
import type { Filters, Task } from './types'
import { waitingTasks } from './waiting'

/** Keep the clicked scope and its order, but read current rows and exclude any that no longer match. */
export function exportScope(ids: readonly string[], current: readonly Task[], filters: Filters, stuck: ReadonlyMap<string, unknown>): Task[] {
  const byId = new Map(current.map((task) => [task.id, task]))
  const waiting = waitingTasks(current)
  return [...new Set(ids)].flatMap((id) => {
    const task = byId.get(id)
    return task && matchesFilters(task, filters, waiting, stuck) ? [task] : []
  })
}
