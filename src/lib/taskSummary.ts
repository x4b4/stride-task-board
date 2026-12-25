import { parseDescription } from './checklist'
import { PRIORITY_META, STATUS_META } from './constants'
import { formatEstimate } from './duration'
import type { Label, Task, TeamMember } from './types'

/** Share the visible work as plain text, without adding internal IDs, board links or comments. */
export function taskSummary(task: Task, members: TeamMember[], labels: Label[]): string {
  const { prose, items, repeat, estimate, spent } = parseDescription(task.description)
  const names = (ids: string[], options: { id: string; name: string }[]) =>
    options.filter((option) => ids.includes(option.id)).map((option) => option.name).join(', ')
  const people = names(task.assignee_ids, members)
  const tags = names(task.label_ids, labels)
  const details = [
    STATUS_META[task.status].label,
    PRIORITY_META[task.priority].label + ' priority',
    task.due_date && 'Due ' + task.due_date,
    estimate && 'Takes ' + formatEstimate(estimate),
    spent && 'Spent ' + formatEstimate(spent),
    repeat && 'Repeats every ' + repeat,
    people && 'Assigned: ' + people,
    tags && 'Labels: ' + tags,
  ].filter(Boolean)
  const checklist = items.map((item) => `- [${item.done ? 'x' : ' '}] ${item.text}`).join('\n')
  return [[task.title, ...details].join('\n'), prose, checklist].filter(Boolean).join('\n\n')
}
