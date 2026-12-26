import { addDays, format } from 'date-fns'
import { dueGroup, type Grouping } from './group'
import { UNASSIGNED, type Priority, type Status, type Task, type TaskPatch } from './types'

/**
 * What dragging a task from one list group to another changes, or null when that group can't take it.
 * With a person or label, the new one takes the place of the one it was dragged from.
 */
export function groupPatch(task: Task, by: Grouping, from: string, to: string, now = new Date()): TaskPatch | null {
  if (from === to) return null
  switch (by) {
    case 'status':
      return { status: to as Status }
    case 'priority':
      return { priority: to as Priority }
    case 'person':
      if (to === UNASSIGNED) return { assignee_ids: [] }
      return { assignee_ids: swap(task.assignee_ids, from, to) }
    case 'label':
      if (to === 'none') return { label_ids: [] }
      return { label_ids: swap(task.label_ids, from, to) }
    case 'due': {
      if (to === 'done') return { status: 'done' }
      // Finished tasks aren't sorted by date. Overdue and Later name no day to pick.
      if (dueGroup(task, now) === 'done') return null
      if (to === 'none') return { due_date: null }
      const days = { today: 0, week: 7 }[to]
      return days === undefined ? null : { due_date: format(addDays(now, days), 'yyyy-MM-dd') }
    }
    case 'none':
      return null
  }
}

const swap = (ids: string[], from: string, to: string) => {
  const rest = ids.filter((id) => id !== to)
  return rest.includes(from) ? rest.map((id) => (id === from ? to : id)) : [...rest, to]
}
