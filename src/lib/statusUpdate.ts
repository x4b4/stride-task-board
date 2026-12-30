import { addDays, differenceInCalendarDays, isValid, parseISO, startOfDay } from 'date-fns'
import { formatDue, getDueState } from './dates'
import type { Activity, Task, TeamMember } from './types'

export const PERIODS = ['day', 'week'] as const
/** `day` goes back to the last working day, so Monday's update includes Friday and the weekend. */
export type Period = (typeof PERIODS)[number]

export function periodStart(period: Period, now = new Date()): Date {
  const back = period === 'week' ? 7 : { 0: 2, 1: 3 }[now.getDay()] ?? 1
  return startOfDay(addDays(now, -back))
}

/** Exact reporting dates start at the beginning of the local calendar day, not UTC. */
export function reportStart(value: string, now = new Date()): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-')) return null
  const date = parseISO(value)
  return isValid(date) && differenceInCalendarDays(date, now) <= 0 ? date : null
}

/** Finished tasks that changed since then, newest first. A task that hasn't changed can't have been finished since. */
export const maybeFinished = (tasks: readonly Task[], since: Date): Task[] =>
  tasks
    .filter((t) => t.status === 'done' && new Date(t.updated_at) >= since)
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))

export interface FinishedDate {
  at: string
  recorded: boolean
}

/** When a finished task was last moved to Done, or was added as done. Keep the
 * historical creation-date fallback for counts, but distinguish missing history. */
export function finishedAt(task: Task, activity: readonly Activity[]): FinishedDate {
  const changes = activity.filter((a) => a.kind === 'status_changed').sort((a, b) => a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0)
  const lastDone = changes.findLast((a) => a.meta.to === 'done')
  const lastChange = changes.at(-1)
  const createdDone = activity.some((a) => a.kind === 'created' && a.meta.status === 'done')
  return {
    at: lastDone?.created_at ?? task.created_at,
    recorded: lastChange ? lastChange.meta.to === 'done' : createdDone,
  }
}

interface Lookups {
  members: Map<string, TeamMember>
  waiting: Map<string, Task[]>
}

/** What got done, what's under way and what's stuck, as plain text to paste in a chat or email. Empty when there's nothing to say. */
export function statusUpdate(tasks: readonly Task[], finished: readonly Task[], { members, waiting }: Lookups, now = new Date()): string {
  // The full dependency graph still decides readiness, but only the chosen
  // tasks belong in the text someone may paste into a chat or email.
  const visible = new Map(tasks.map((task) => [task.id, task]))
  const waitingNote = (task: Task) => {
    const blockers = [...new Map((waiting.get(task.id) ?? []).map((blocker) => [blocker.id, blocker])).values()]
    const names = blockers.filter((blocker) => visible.has(blocker.id)).map((blocker) => `“${blocker.title.replace(/\s+/g, ' ').trim()}”`)
    const outside = blockers.length - names.length
    if (outside) names.push(`${outside} ${outside === 1 ? 'task' : 'tasks'} outside selection`)
    return names.length ? `on ${names.join(' and ')}` : null
  }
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
    ['Done', finished.flatMap((f) => { const t = visible.get(f.id); return t?.status === 'done' ? [line(t)] : [] })],
    ['In progress', active('in_progress')],
    ['In review', active('in_review')],
    ['Waiting', inOrder.filter((t) => waiting.has(t.id)).map((t) => line(t, waitingNote(t), due(t)))],
    ['Overdue, not started', inOrder.filter((t) => t.status === 'todo' && !waiting.has(t.id) && t.due_date && getDueState(t.due_date, t.status, now) === 'overdue').map((t) => line(t, due(t)))],
  ]
  return sections.filter(([, lines]) => lines.length > 0).map(([title, lines]) => [title, ...lines].join('\n')).join('\n\n')
}
