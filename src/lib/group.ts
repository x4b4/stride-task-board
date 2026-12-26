import { addDays, format } from 'date-fns'
import { PRIORITY_META, STATUS_META } from './constants'
import { sortTasks, type Sort } from './sort'
import { PRIORITIES, STATUSES, UNASSIGNED, type Label, type Task, type TeamMember } from './types'

export const GROUPINGS = { status: 'Status', due: 'Due date', person: 'Person', priority: 'Priority', label: 'Label', none: 'None' } as const
export type Grouping = keyof typeof GROUPINGS

export interface TaskGroup {
  key: string
  name: string
  color: string
  tasks: Task[]
}

const DUE_GROUPS = {
  overdue: { name: 'Overdue', color: 'var(--danger)' },
  today: { name: 'Today', color: 'var(--warning)' },
  week: { name: 'Next 7 days', color: 'var(--accent)' },
  later: { name: 'Later', color: 'var(--ink-3)' },
  none: { name: 'No due date', color: 'var(--line-strong)' },
  done: { name: 'Finished', color: STATUS_META.done.color },
}

/** Finished tasks are never overdue, so they get a group of their own. */
export function dueGroup(task: Pick<Task, 'due_date' | 'status'>, now = new Date()): keyof typeof DUE_GROUPS {
  if (task.status === 'done') return 'done'
  if (!task.due_date) return 'none'
  const today = format(now, 'yyyy-MM-dd')
  if (task.due_date < today) return 'overdue'
  if (task.due_date === today) return 'today'
  return task.due_date <= format(addDays(now, 7), 'yyyy-MM-dd') ? 'week' : 'later'
}

/** Positions only mean something inside one column, so "Board order" goes column by column. */
const inBoardOrder = (tasks: Task[]) => STATUSES.flatMap((s) => sortTasks(tasks.filter((t) => t.status === s), 'board'))

/**
 * The list's sections, without empty ones unless asked. A task with two people or labels is in both
 * of their groups. Person, Priority and Label put finished tasks at the end.
 * None keeps one list with the chosen order across every status.
 */
export function groupTasks(
  tasks: Task[],
  by: Grouping,
  sort: Sort,
  { members, labels }: { members: Map<string, TeamMember>; labels: Map<string, Label> },
  now = new Date(),
  keepEmpty = false,
): TaskGroup[] {
  const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name)
  const pick = (test: (t: Task) => boolean) => tasks.filter(test)
  const groups: Record<Grouping, () => TaskGroup[]> = {
    none: () => [{ key: 'all', name: 'All tasks', color: 'var(--accent)', tasks }],
    status: () => STATUSES.map((s) => ({ key: s, name: STATUS_META[s].label, color: STATUS_META[s].color, tasks: pick((t) => t.status === s) })),
    due: () =>
      (Object.keys(DUE_GROUPS) as (keyof typeof DUE_GROUPS)[]).map((key) => ({ key, ...DUE_GROUPS[key], tasks: pick((t) => dueGroup(t, now) === key) })),
    person: () => [
      ...[...members.values()].sort(byName).map((m) => ({ key: m.id, name: m.name, color: m.color, tasks: pick((t) => t.assignee_ids.includes(m.id)) })),
      { key: UNASSIGNED, name: 'Nobody assigned', color: 'var(--line-strong)', tasks: pick((t) => !t.assignee_ids.some((id) => members.has(id))) },
    ],
    priority: () => PRIORITIES.map((p) => ({ key: p, name: PRIORITY_META[p].label, color: PRIORITY_META[p].color, tasks: pick((t) => t.priority === p) })),
    label: () => [
      ...[...labels.values()].sort(byName).map((l) => ({ key: l.id, name: l.name, color: l.color, tasks: pick((t) => t.label_ids.includes(l.id)) })),
      { key: 'none', name: 'No label', color: 'var(--line-strong)', tasks: pick((t) => !t.label_ids.some((id) => labels.has(id))) },
    ],
  }
  // Grouped by date, the soonest comes first unless another order was picked.
  const order: Sort = by === 'due' && sort === 'board' ? 'due' : sort
  const sorted = (list: Task[]) => {
    if (by === 'status') return sortTasks(list, sort)
    const all = order === 'board' ? inBoardOrder(list) : sortTasks(list, order)
    if (by === 'none') return all
    return [...all.filter((t) => t.status !== 'done'), ...all.filter((t) => t.status === 'done')]
  }
  return groups[by]()
    .filter((g) => keepEmpty || g.tasks.length > 0)
    .map((g) => ({ ...g, tasks: sorted(g.tasks) }))
}
