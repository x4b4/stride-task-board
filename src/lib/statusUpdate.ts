import { addDays, startOfDay } from 'date-fns'
import { formatDue, getDueState } from './dates'
import type { Activity, Task, TeamMember } from './types'

export const PERIODS = ['day', 'week'] as const
/** `day` goes back to the last working day, so Monday's update includes Friday and the weekend. */
export type Period = (typeof PERIODS)[number]

export function periodStart(period: Period, now = new Date()): Date {
  const back = period === 'week' ? 7 : { 0: 2, 1: 3 }[now.getDay()] ?? 1
  return startOfDay(addDays(now, -back))
}

/** Finished tasks that changed since then, newest first. A task that hasn't changed can't have been finished since. */
export const maybeFinished = (tasks: readonly Task[], since: Date): Task[] =>
  tasks
    .filter((t) => t.status === 'done' && new Date(t.updated_at) >= since)
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))

/** When a finished task was last moved to Done. One that was added as done never moved. */
export function finishedAt(task: Task, activity: readonly Activity[]): string {
  const moves = activity.filter((a) => a.kind === 'status_changed' && a.meta.to === 'done').map((a) => a.created_at)
  return moves.sort().at(-1) ?? task.created_at
}

interface Lookups {
  members: Map<string, TeamMember>
  waiting: Map<string, Task[]>
}

/** What got done, what's under way and what's stuck, as plain text to paste in a chat or email. Empty when there's nothing to say. */
export function statusUpdate(tasks: readonly Task[], finished: readonly Task[], { members, waiting }: Lookups, now = new Date()): string {
  const line = (task: Task, ...notes: (string | false | null)[]) => {
    const names = task.assignee_ids.flatMap((id) => members.get(id)?.name ?? [])
    const extra = [names.join(' and '), ...notes].filter(Boolean).join(', ')
    return `- ${task.title.replace(/\s+/g, ' ').trim()}${extra ? ` (${extra})` : ''}`
  }
  const due = (task: Task) => {
    if (!task.due_date) return null
    const day = formatDue(task.due_date, now)
    const word = /day$|tomorrow/i.test(day) ? day.toLowerCase() : day
    return getDueState(task.due_date, task.status, now) === 'overdue' ? `due ${word}, overdue` : `due ${word}`
  }
  const inOrder = tasks.filter((t) => t.status !== 'done').sort((a, b) => a.position - b.position)
  const active = (status: Task['status']) => inOrder.filter((t) => t.status === status && !waiting.has(t.id)).map((t) => line(t, due(t)))
  const sections: [string, string[]][] = [
    ['Done', finished.map((t) => line(t))],
    ['In progress', active('in_progress')],
    ['In review', active('in_review')],
    ['Waiting', inOrder.filter((t) => waiting.has(t.id)).map((t) => line(t, `on ${waiting.get(t.id)!.map((w) => `“${w.title}”`).join(' and ')}`, due(t)))],
    ['Overdue, not started', inOrder.filter((t) => t.status === 'todo' && !waiting.has(t.id) && t.due_date && getDueState(t.due_date, t.status, now) === 'overdue').map((t) => line(t, due(t)))],
  ]
  return sections.filter(([, lines]) => lines.length > 0).map(([title, lines]) => [title, ...lines].join('\n')).join('\n\n')
}
