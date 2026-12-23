import { freshDescription } from './checklist'
import type { NewTask, Task } from './types'

/** Copy the work itself, not completed progress, old deadlines or a repeat schedule. */
export function copyTask(task: Task): NewTask {
  const suffix = ' (copy)'
  // Titles share the 200-character limit in the form and database.
  const title = task.title.slice(0, 200 - suffix.length).replace(/[\uD800-\uDBFF]$/, '').trimEnd()
  return {
    title: title + suffix,
    description: freshDescription(task.description),
    status: 'todo',
    priority: task.priority,
    due_date: null,
    assignee_ids: [...task.assignee_ids],
    label_ids: [...task.label_ids],
  }
}
