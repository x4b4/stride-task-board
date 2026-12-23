import { matchesDue } from './filters'
import { UNASSIGNED, type Task } from './types'

export interface OpenCount {
  open: number
  overdue: number
}

/** Unfinished tasks for each person and label id. Tasks nobody has are under UNASSIGNED. */
export function openCounts(tasks: Task[]): Map<string, OpenCount> {
  const counts = new Map<string, OpenCount>()
  for (const task of tasks) {
    if (task.status === 'done') continue
    const overdue = matchesDue(task, 'overdue') ? 1 : 0
    for (const id of [...(task.assignee_ids.length ? task.assignee_ids : [UNASSIGNED]), ...task.label_ids]) {
      const c = counts.get(id) ?? { open: 0, overdue: 0 }
      counts.set(id, { open: c.open + 1, overdue: c.overdue + overdue })
    }
  }
  return counts
}

/** "3 open, 1 overdue" */
export const countText = ({ open, overdue }: OpenCount) => `${open} open${overdue ? `, ${overdue} overdue` : ''}`
