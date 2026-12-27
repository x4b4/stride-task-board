/**
 * The data layer the rest of the app talks to. Components and hooks only import
 * this file; it forwards to Supabase or to the in-browser demo store. The
 * backend is a dynamic import, so demo visitors never download the Supabase SDK.
 */
import { isDemo } from './mode'
import type { Activity, Comment, Label, NewTask, Task, TaskPatch, TeamMember } from './types'

export interface GuestUser {
  id: string
}

export interface Backend {
  ensureGuest(): Promise<GuestUser>
  /** Leave the current workspace so the next ensureGuest() creates a fresh one. */
  resetGuest(): Promise<void>
  /** Called when another tab switches to a different guest. Returns an unsubscribe. */
  onGuestChange(cb: (user: GuestUser) => void): () => void
  /** Called when tasks change outside this tab. Returns an unsubscribe. */
  onTasksChange(userId: string, cb: () => void): () => void

  fetchTasks(): Promise<Task[]>
  createTask(input: NewTask & { position: number }): Promise<Task>
  updateTask(id: string, patch: TaskPatch, previous: Task, compareDescription?: boolean): Promise<void>
  deleteTask(id: string): Promise<void>

  fetchMembers(): Promise<TeamMember[]>
  createMember(input: Pick<TeamMember, 'name' | 'color'>): Promise<TeamMember>
  updateMember(id: string, input: Pick<TeamMember, 'name' | 'color'>): Promise<TeamMember>
  deleteMember(id: string): Promise<void>

  fetchLabels(): Promise<Label[]>
  createLabel(input: Pick<Label, 'name' | 'color'>): Promise<Label>
  updateLabel(id: string, input: Pick<Label, 'name' | 'color'>): Promise<Label>
  deleteLabel(id: string): Promise<void>

  fetchComments(taskId: string): Promise<Comment[]>
  addComment(taskId: string, body: string): Promise<Comment>
  deleteComment(id: string): Promise<void>
  fetchActivity(taskId: string): Promise<Activity[]>
}

let loading: Promise<Backend> | null = null
const load = (): Promise<Backend> => {
  loading ??= isDemo
    ? import('./demoApi').then((m) => m.demoApi)
    : import('./supabaseApi').then((m) => m.supabaseApi)
  // A failed chunk download must not be cached, or "Try again" could never work.
  loading.catch(() => (loading = null))
  return loading
}

type AsyncMethod = Exclude<keyof Backend, 'onGuestChange' | 'onTasksChange'>
const forward =
  <K extends AsyncMethod>(name: K) =>
  async (...args: Parameters<Backend[K]>): Promise<Awaited<ReturnType<Backend[K]>>> => {
    const backend = await load()
    return (backend[name] as (...a: unknown[]) => Promise<Awaited<ReturnType<Backend[K]>>>)(...args)
  }

/** Subscribe once the backend has loaded; safe to unsubscribe before that. */
function subscribe(start: (b: Backend) => () => void): () => void {
  let stop: (() => void) | undefined
  let cancelled = false
  load().then(
    (b) => {
      if (!cancelled) stop = start(b)
    },
    () => {},
  )
  return () => {
    cancelled = true
    stop?.()
  }
}

export const ensureGuest = forward('ensureGuest')
export const resetGuest = forward('resetGuest')
export const onGuestChange = (cb: (user: GuestUser) => void) => subscribe((b) => b.onGuestChange(cb))
export const onTasksChange = (userId: string, cb: () => void) => subscribe((b) => b.onTasksChange(userId, cb))
export const fetchTasks = forward('fetchTasks')
export const createTask = forward('createTask')
export const updateTask = forward('updateTask')
export const deleteTask = forward('deleteTask')
export const fetchMembers = forward('fetchMembers')
export const createMember = forward('createMember')
export const updateMember = forward('updateMember')
export const deleteMember = forward('deleteMember')
export const fetchLabels = forward('fetchLabels')
export const createLabel = forward('createLabel')
export const updateLabel = forward('updateLabel')
export const deleteLabel = forward('deleteLabel')
export const fetchComments = forward('fetchComments')
export const addComment = forward('addComment')
export const deleteComment = forward('deleteComment')
export const fetchActivity = forward('fetchActivity')
