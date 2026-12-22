import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect } from 'react'
import { toast } from 'sonner'
import * as api from '../lib/api'
import { formatDue } from '../lib/dates'
import { topOf } from '../lib/position'
import type { Label, NewTask, Task, TaskPatch, TeamMember } from '../lib/types'

export const keys = {
  tasks: ['tasks'] as const,
  members: ['members'] as const,
  labels: ['labels'] as const,
  comments: (taskId: string) => ['comments', taskId] as const,
  activity: (taskId: string) => ['activity', taskId] as const,
}

const errorText = (e: unknown) => {
  const msg = e instanceof Error && e.message ? e.message : 'Something went wrong'
  return /[.!?]$/.test(msg) ? msg : `${msg}.`
}

/** Tasks the user deleted but can still undo. Hidden from refetches until the delete is final. */
const pendingDeletes = new Map<string, () => void>()
const fetchVisibleTasks = async () => (await api.fetchTasks()).filter((t) => !pendingDeletes.has(t.id))

if (typeof window !== 'undefined') {
  // Leaving the page counts as "didn't undo".
  window.addEventListener('pagehide', () => [...pendingDeletes.values()].forEach((commit) => commit()))
}

// ---------------------------------------------------------------- reads

export const useTasks = () => useQuery({ queryKey: keys.tasks, queryFn: fetchVisibleTasks })
export const useMembers = () => useQuery({ queryKey: keys.members, queryFn: api.fetchMembers })
export const useLabels = () => useQuery({ queryKey: keys.labels, queryFn: api.fetchLabels })
export const useComments = (taskId: string) =>
  useQuery({ queryKey: keys.comments(taskId), queryFn: () => api.fetchComments(taskId) })
export const useActivity = (taskId: string) =>
  useQuery({ queryKey: keys.activity(taskId), queryFn: () => api.fetchActivity(taskId) })

/**
 * Live updates: refetch the board when tasks change elsewhere (another tab or
 * device for the same guest). Skipped while a local mutation is in flight so a
 * refetch can't momentarily undo an optimistic update.
 */
export function useRealtimeTasks(userId: string) {
  const qc = useQueryClient()
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const unsubscribe = api.onTasksChange(userId, () => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        if (qc.isMutating() === 0) void qc.invalidateQueries({ queryKey: keys.tasks })
      }, 400)
    })
    return () => {
      clearTimeout(timer)
      unsubscribe()
    }
  }, [qc, userId])
}

// ---------------------------------------------------------------- task writes

/**
 * Optimistic task update. The cache is patched synchronously (so a dropped card
 * never flickers back to its old column), then persisted; on failure the task
 * is rolled back and a toast explains what happened.
 */
export function useUpdateTask() {
  const qc = useQueryClient()
  // Handlers live on the mutation, not on mutate(): those only run for the latest
  // call and are dropped when the component unmounts, which would lose the
  // rollback for a quick second drag or a save made while closing the drawer.
  const { mutate } = useMutation({
    mutationFn: (v: { id: string; patch: TaskPatch; previous: Task; errorTitle?: string }) =>
      api.updateTask(v.id, v.patch, v.previous),
    onError: (e, { id, patch, previous, errorTitle }) => {
      // Undo only the fields this change touched, so a newer edit survives.
      const undo = Object.fromEntries(Object.keys(patch).map((k) => [k, previous[k as keyof Task]])) as TaskPatch
      qc.setQueryData<Task[]>(keys.tasks, (cur) => cur?.map((t) => (t.id === id ? { ...t, ...undo } : t)))
      toast.error(errorTitle ?? 'Couldn’t save your change', { description: `${errorText(e)} Change reverted.` })
    },
    onSettled: (_d, _e, v) => {
      // The last change in flight refreshes the board; earlier ones would undo newer optimistic edits.
      if (qc.isMutating() === 1) void qc.invalidateQueries({ queryKey: keys.tasks })
      void qc.invalidateQueries({ queryKey: keys.activity(v.id) })
    },
  })

  return useCallback(
    (id: string, patch: TaskPatch, opts?: { errorTitle?: string }) => {
      const list = qc.getQueryData<Task[]>(keys.tasks)
      const previous = list?.find((t) => t.id === id)
      if (!list || !previous) return
      void qc.cancelQueries({ queryKey: keys.tasks })
      qc.setQueryData<Task[]>(keys.tasks, list.map((t) => (t.id === id ? { ...t, ...patch } : t)))
      mutate({ id, patch, previous, errorTitle: opts?.errorTitle })
    },
    [qc, mutate],
  )
}

/** Give a task a new due date from the calendar, with an undo. */
export function useReschedule() {
  const update = useUpdateTask()
  return useCallback(
    (task: Task, due: string) => {
      update(task.id, { due_date: due }, { errorTitle: 'Couldn’t change the due date' })
      toast.success(`Due ${formatDue(due)}`, {
        description: task.title,
        action: { label: 'Undo', onClick: () => update(task.id, { due_date: task.due_date }) },
      })
    },
    [update],
  )
}

/** Mark a task done (or reopen it) in one click, with an undo that restores its exact place. */
export function useToggleDone() {
  const qc = useQueryClient()
  const update = useUpdateTask()
  return useCallback(
    (task: Task) => {
      const status = task.status === 'done' ? 'todo' : 'done'
      update(task.id, { status, position: topOf(qc.getQueryData<Task[]>(keys.tasks) ?? [], status) })
      toast.success(status === 'done' ? 'Task completed' : 'Moved back to To Do', {
        description: task.title,
        action: { label: 'Undo', onClick: () => update(task.id, { status: task.status, position: task.position }) },
      })
    },
    [qc, update],
  )
}

export function useCreateTask() {
  const qc = useQueryClient()
  return useMutation({
    // New tasks go to the top of their column.
    mutationFn: (input: NewTask) =>
      api.createTask({ ...input, position: topOf(qc.getQueryData<Task[]>(keys.tasks) ?? [], input.status) }),
    onSuccess: (task) => {
      qc.setQueryData<Task[]>(keys.tasks, (cur) => [...(cur ?? []), task])
      void qc.invalidateQueries({ queryKey: keys.tasks })
    },
    onError: (e) => toast.error('Couldn’t create the task', { description: errorText(e) }),
  })
}

const UNDO_MS = 6000

/**
 * Delete with undo. The task disappears at once, but the real delete (which also
 * removes its comments and history) only runs when the undo window closes.
 */
export function useDeleteTask() {
  const qc = useQueryClient()
  return useCallback(
    (task: Task) => {
      const restore = () => {
        pendingDeletes.delete(task.id)
        qc.setQueryData<Task[]>(keys.tasks, (cur) => (cur && !cur.some((t) => t.id === task.id) ? [...cur, task] : cur))
        void qc.invalidateQueries({ queryKey: keys.tasks })
      }
      const commit = () => {
        clearTimeout(timer)
        toast.dismiss(toastId) // hovering pauses the toast; don't offer an undo that's too late
        api.deleteTask(task.id).then(
          () => pendingDeletes.delete(task.id),
          (e) => {
            restore()
            toast.error('Couldn’t delete the task', { description: errorText(e) })
          },
        )
      }
      const timer = setTimeout(commit, UNDO_MS)
      pendingDeletes.set(task.id, commit)
      void qc.cancelQueries({ queryKey: keys.tasks })
      qc.setQueryData<Task[]>(keys.tasks, (cur) => cur?.filter((t) => t.id !== task.id))
      const toastId = toast('Task deleted', {
        description: task.title,
        duration: UNDO_MS - 500,
        action: {
          label: 'Undo',
          onClick: () => {
            clearTimeout(timer)
            restore()
          },
        },
      })
    },
    [qc],
  )
}

// ---------------------------------------------------------------- members & labels

export function useCreateMember() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: api.createMember,
    onSuccess: (m) => qc.setQueryData<TeamMember[]>(keys.members, (cur) => [...(cur ?? []), m]),
    onError: (e) => toast.error('Couldn’t add team member', { description: errorText(e) }),
  })
}

export function useUpdateMember() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...input }: Pick<TeamMember, 'id' | 'name' | 'color'>) => api.updateMember(id, input),
    onSuccess: (m) => qc.setQueryData<TeamMember[]>(keys.members, (cur) => cur?.map((x) => (x.id === m.id ? m : x))),
    onError: (e) => toast.error('Couldn’t save that person', { description: errorText(e) }),
  })
}

export function useDeleteMember() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: api.deleteMember,
    onSuccess: (_d, id) => {
      qc.setQueryData<TeamMember[]>(keys.members, (cur) => cur?.filter((m) => m.id !== id))
      void qc.invalidateQueries({ queryKey: keys.tasks })
    },
    onError: (e) => toast.error('Couldn’t remove team member', { description: errorText(e) }),
  })
}

export function useCreateLabel() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: api.createLabel,
    onSuccess: (l) => qc.setQueryData<Label[]>(keys.labels, (cur) => [...(cur ?? []), l]),
    onError: (e) => toast.error('Couldn’t create label', { description: errorText(e) }),
  })
}

export function useUpdateLabel() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...input }: Pick<Label, 'id' | 'name' | 'color'>) => api.updateLabel(id, input),
    onSuccess: (l) => qc.setQueryData<Label[]>(keys.labels, (cur) => cur?.map((x) => (x.id === l.id ? l : x))),
    onError: (e) => toast.error('Couldn’t save the label', { description: errorText(e) }),
  })
}

export function useDeleteLabel() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: api.deleteLabel,
    onSuccess: (_d, id) => {
      qc.setQueryData<Label[]>(keys.labels, (cur) => cur?.filter((l) => l.id !== id))
      void qc.invalidateQueries({ queryKey: keys.tasks })
    },
    onError: (e) => toast.error('Couldn’t delete label', { description: errorText(e) }),
  })
}

// ---------------------------------------------------------------- comments

export function useAddComment(taskId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: string) => api.addComment(taskId, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.comments(taskId) })
      qc.setQueryData<Task[]>(keys.tasks, (cur) =>
        cur?.map((t) => (t.id === taskId ? { ...t, comment_count: t.comment_count + 1 } : t)),
      )
    },
    onError: (e) => toast.error('Couldn’t post comment', { description: errorText(e) }),
  })
}

export function useDeleteComment(taskId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: api.deleteComment,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.comments(taskId) })
      qc.setQueryData<Task[]>(keys.tasks, (cur) =>
        cur?.map((t) => (t.id === taskId ? { ...t, comment_count: Math.max(0, t.comment_count - 1) } : t)),
      )
    },
    onError: (e) => toast.error('Couldn’t delete comment', { description: errorText(e) }),
  })
}
