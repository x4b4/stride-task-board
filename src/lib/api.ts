/**
 * Thin typed data layer over Supabase. Components never call `supabase` directly;
 * they go through these functions (via React Query hooks in src/hooks/queries.ts).
 *
 * user_id is never sent from the client: every table defaults it to auth.uid(),
 * and RLS rejects any row whose user_id isn't the caller's.
 */
import type { PostgrestError } from '@supabase/supabase-js'
import { todayISO } from './dates'
import { supabase } from './supabase'
import type { Activity, Comment, Label, NewTask, Task, TaskPatch, TeamMember } from './types'

export class ApiError extends Error {
  readonly code?: string
  constructor(message: string, code?: string) {
    super(message)
    this.code = code
  }
}

function check<T>(res: { data: T | null; error: PostgrestError | null }): T {
  if (res.error) throw new ApiError(friendlyMessage(res.error), res.error.code)
  return res.data as T
}

function friendlyMessage(error: PostgrestError): string {
  if (error.code === '42501') return 'You don’t have permission to do that.'
  if (error.code === '23505') return 'That name is already taken.'
  if (error.code === '23514') return 'That value isn’t allowed (check the length).'
  if (error.message?.toLowerCase().includes('fetch')) return 'Can’t reach the server. Check your connection.'
  return error.message || 'Something went wrong.'
}

// ---------------------------------------------------------------- tasks

const TASK_SELECT = '*, task_assignees(member_id), task_labels(label_id), comments(count)'

interface TaskRow extends Omit<Task, 'assignee_ids' | 'label_ids' | 'comment_count'> {
  task_assignees: { member_id: string }[]
  task_labels: { label_id: string }[]
  comments: { count: number }[]
}

function toTask(row: TaskRow): Task {
  const { task_assignees, task_labels, comments, ...rest } = row
  return {
    ...rest,
    assignee_ids: task_assignees.map((a) => a.member_id),
    label_ids: task_labels.map((l) => l.label_id),
    comment_count: comments[0]?.count ?? 0,
  }
}

export async function fetchTasks(): Promise<Task[]> {
  const rows = check(await supabase.from('tasks').select(TASK_SELECT).order('position'))
  return (rows as unknown as TaskRow[]).map(toTask)
}

export async function createTask(input: NewTask & { position: number }): Promise<Task> {
  const { assignee_ids = [], label_ids = [], ...fields } = input
  const row = check(await supabase.from('tasks').insert(fields).select('*').single()) as Task
  await syncLinks(row.id, { assignee_ids, label_ids }, { assignee_ids: [], label_ids: [] })
  return { ...row, assignee_ids, label_ids, comment_count: 0 }
}

export async function updateTask(id: string, patch: TaskPatch, previous: Task): Promise<void> {
  const { assignee_ids, label_ids, ...columns } = patch
  if (Object.keys(columns).length > 0) {
    check(await supabase.from('tasks').update(columns).eq('id', id))
  }
  await syncLinks(id, { assignee_ids, label_ids }, previous)
}

export async function deleteTask(id: string): Promise<void> {
  check(await supabase.from('tasks').delete().eq('id', id))
}

/** Diff the desired link sets against the previous ones and apply only the changes. */
async function syncLinks(
  taskId: string,
  next: Pick<TaskPatch, 'assignee_ids' | 'label_ids'>,
  prev: Pick<Task, 'assignee_ids' | 'label_ids'>,
) {
  const ops: PromiseLike<{ data: unknown; error: PostgrestError | null }>[] = []
  const diff = (a: string[], b: string[]) => a.filter((x) => !b.includes(x))

  if (next.assignee_ids) {
    const added = diff(next.assignee_ids, prev.assignee_ids)
    const removed = diff(prev.assignee_ids, next.assignee_ids)
    if (added.length) ops.push(supabase.from('task_assignees').insert(added.map((member_id) => ({ task_id: taskId, member_id }))))
    if (removed.length) ops.push(supabase.from('task_assignees').delete().eq('task_id', taskId).in('member_id', removed))
  }
  if (next.label_ids) {
    const added = diff(next.label_ids, prev.label_ids)
    const removed = diff(prev.label_ids, next.label_ids)
    if (added.length) ops.push(supabase.from('task_labels').insert(added.map((label_id) => ({ task_id: taskId, label_id }))))
    if (removed.length) ops.push(supabase.from('task_labels').delete().eq('task_id', taskId).in('label_id', removed))
  }
  for (const res of await Promise.all(ops)) check(res)
}

// ---------------------------------------------------------------- team members

export async function fetchMembers(): Promise<TeamMember[]> {
  return check(await supabase.from('team_members').select('id, name, color, created_at').order('created_at'))
}

export async function createMember(input: Pick<TeamMember, 'name' | 'color'>): Promise<TeamMember> {
  return check(await supabase.from('team_members').insert(input).select('id, name, color, created_at').single())
}

export async function deleteMember(id: string): Promise<void> {
  check(await supabase.from('team_members').delete().eq('id', id))
}

// ---------------------------------------------------------------- labels

export async function fetchLabels(): Promise<Label[]> {
  return check(await supabase.from('labels').select('id, name, color, created_at').order('created_at'))
}

export async function createLabel(input: Pick<Label, 'name' | 'color'>): Promise<Label> {
  return check(await supabase.from('labels').insert(input).select('id, name, color, created_at').single())
}

export async function deleteLabel(id: string): Promise<void> {
  check(await supabase.from('labels').delete().eq('id', id))
}

// ---------------------------------------------------------------- comments & activity

export async function fetchComments(taskId: string): Promise<Comment[]> {
  return check(
    await supabase.from('comments').select('id, task_id, body, created_at').eq('task_id', taskId).order('created_at'),
  )
}

export async function addComment(taskId: string, body: string): Promise<Comment> {
  return check(
    await supabase.from('comments').insert({ task_id: taskId, body }).select('id, task_id, body, created_at').single(),
  )
}

export async function deleteComment(id: string): Promise<void> {
  check(await supabase.from('comments').delete().eq('id', id))
}

export async function fetchActivity(taskId: string): Promise<Activity[]> {
  return check(
    await supabase
      .from('task_activity')
      .select('id, task_id, kind, meta, created_at')
      .eq('task_id', taskId)
      .order('created_at'),
  )
}

// ---------------------------------------------------------------- workspace

export async function seedWorkspace(): Promise<void> {
  // Pass the local date so sample due dates are relative to the guest's timezone.
  check(await supabase.rpc('seed_workspace', { today: todayISO() }))
}
