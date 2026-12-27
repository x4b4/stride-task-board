/**
 * Supabase implementation of the Backend interface in lib/api.ts.
 *
 * user_id is never sent from the client: every table defaults it to auth.uid(),
 * and RLS rejects any row whose user_id isn't the caller's.
 */
import type { PostgrestError } from '@supabase/supabase-js'
import type { Backend, GuestUser } from './api'
import { todayISO } from './dates'
import { supabase } from './supabase'
import type { Activity, Comment, Label, NewTask, Task, TaskPatch, TeamMember } from './types'

class ApiError extends Error {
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

async function fetchTasks(): Promise<Task[]> {
  const rows = check(await supabase.from('tasks').select(TASK_SELECT).order('position'))
  return (rows as unknown as TaskRow[]).map(toTask)
}

async function createTask(input: NewTask & { position: number }): Promise<Task> {
  const { assignee_ids = [], label_ids = [], ...fields } = input
  const row = check(await supabase.from('tasks').insert(fields).select('*').single()) as Task
  await syncLinks(row.id, { assignee_ids, label_ids }, { assignee_ids: [], label_ids: [] })
  return { ...row, assignee_ids, label_ids, comment_count: 0 }
}

async function updateTask(id: string, patch: TaskPatch, previous: Task, compareDescription = false): Promise<void> {
  const { assignee_ids, label_ids, ...columns } = patch
  if (Object.keys(columns).length > 0) {
    const query = supabase.from('tasks').update(columns).eq('id', id)
    if (compareDescription) {
      // A checklist move/Undo must acknowledge an existing, unchanged parent
      // before the hook may discard the other copy.
      const unchanged = previous.description === null ? query.is('description', null) : query.eq('description', previous.description)
      const result = await unchanged.select('id').single()
      if (result.error?.code === 'PGRST116') throw new ApiError('The checklist has changed.')
      check(result)
    } else check(await query)
  }
  await syncLinks(id, { assignee_ids, label_ids }, previous)
}

async function deleteTask(id: string): Promise<void> {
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

async function fetchMembers(): Promise<TeamMember[]> {
  return check(await supabase.from('team_members').select('id, name, color, created_at').order('created_at'))
}

async function createMember(input: Pick<TeamMember, 'name' | 'color'>): Promise<TeamMember> {
  return check(await supabase.from('team_members').insert(input).select('id, name, color, created_at').single())
}

async function updateMember(id: string, input: Pick<TeamMember, 'name' | 'color'>): Promise<TeamMember> {
  return check(await supabase.from('team_members').update(input).eq('id', id).select('id, name, color, created_at').single())
}

async function deleteMember(id: string): Promise<void> {
  check(await supabase.from('team_members').delete().eq('id', id))
}

// ---------------------------------------------------------------- labels

async function fetchLabels(): Promise<Label[]> {
  return check(await supabase.from('labels').select('id, name, color, created_at').order('created_at'))
}

async function createLabel(input: Pick<Label, 'name' | 'color'>): Promise<Label> {
  return check(await supabase.from('labels').insert(input).select('id, name, color, created_at').single())
}

async function updateLabel(id: string, input: Pick<Label, 'name' | 'color'>): Promise<Label> {
  return check(await supabase.from('labels').update(input).eq('id', id).select('id, name, color, created_at').single())
}

async function deleteLabel(id: string): Promise<void> {
  check(await supabase.from('labels').delete().eq('id', id))
}

// ---------------------------------------------------------------- comments & activity

async function fetchComments(taskId: string): Promise<Comment[]> {
  return check(
    await supabase.from('comments').select('id, task_id, body, created_at').eq('task_id', taskId).order('created_at'),
  )
}

async function addComment(taskId: string, body: string): Promise<Comment> {
  return check(
    await supabase.from('comments').insert({ task_id: taskId, body }).select('id, task_id, body, created_at').single(),
  )
}

async function deleteComment(id: string): Promise<void> {
  check(await supabase.from('comments').delete().eq('id', id))
}

async function fetchActivity(taskId: string): Promise<Activity[]> {
  return check(
    await supabase
      .from('task_activity')
      .select('id, task_id, kind, meta, created_at')
      .eq('task_id', taskId)
      .order('created_at'),
  )
}

// ---------------------------------------------------------------- guest session

async function ensureGuest(): Promise<GuestUser> {
  const { data, error } = await supabase.auth.getSession()
  if (error) throw error
  if (data.session?.user) return { id: data.session.user.id }

  const signIn = await supabase.auth.signInAnonymously()
  if (signIn.error) throw signIn.error
  const user = signIn.data.user
  if (!user) throw new Error('Supabase returned no user for the guest session.')

  // Give new guests a starter board. Non-fatal: an empty board is still usable.
  try {
    // Pass the local date so sample due dates are relative to the guest's timezone.
    check(await supabase.rpc('seed_workspace', { today: todayISO() }))
  } catch (e) {
    console.warn('Could not seed starter workspace', e)
  }
  return { id: user.id }
}

async function resetGuest(): Promise<void> {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

function onGuestChange(cb: (user: GuestUser) => void) {
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_IN' && session?.user) cb({ id: session.user.id })
  })
  return () => data.subscription.unsubscribe()
}

function onTasksChange(userId: string, cb: () => void) {
  const channel = supabase
    .channel(`tasks:${userId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks', filter: `user_id=eq.${userId}` }, cb)
    .subscribe()
  return () => void supabase.removeChannel(channel)
}

export const supabaseApi: Backend = {
  ensureGuest, resetGuest, onGuestChange, onTasksChange,
  fetchTasks, createTask, updateTask, deleteTask,
  fetchMembers, createMember, updateMember, deleteMember,
  fetchLabels, createLabel, updateLabel, deleteLabel,
  fetchComments, addComment, deleteComment, fetchActivity,
}
