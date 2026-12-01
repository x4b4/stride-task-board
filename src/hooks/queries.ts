import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect } from 'react'
import { toast } from 'sonner'
import * as api from '../lib/api'
import { supabase } from '../lib/supabase'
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

// ---------------------------------------------------------------- reads

export const useTasks = () => useQuery({ queryKey: keys.tasks, queryFn: api.fetchTasks })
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
    const channel = supabase
      .channel(`tasks:${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks', filter: `user_id=eq.${userId}` }, () => {
        clearTimeout(timer)
        timer = setTimeout(() => {
          if (qc.isMutating() === 0) void qc.invalidateQueries({ queryKey: keys.tasks })
        }, 400)
      })
      .subscribe()
    return () => {
      clearTimeout(timer)
      void supabase.removeChannel(channel)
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
  const { mutate } = useMutation({
    mutationFn: (v: { id: string; patch: TaskPatch; previous: Task }) => api.updateTask(v.id, v.patch, v.previous),
    onSettled: (_d, _e, v) => {
      void qc.invalidateQueries({ queryKey: keys.tasks })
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
      mutate(
        { id, patch, previous },
        {
          onError: (e) => {
            qc.setQueryData<Task[]>(keys.tasks, (cur) => cur?.map((t) => (t.id === id ? previous : t)))
            toast.error(opts?.errorTitle ?? 'Couldn’t save your change', { description: `${errorText(e)} Change reverted.` })
          },
        },
      )
    },
    [qc, mutate],
  )
}

export function useCreateTask() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: NewTask) => {
      // New tasks go to the top of their column.
      const tasks = qc.getQueryData<Task[]>(keys.tasks) ?? []
      const inColumn = tasks.filter((t) => t.status === input.status)
      const position = inColumn.length ? Math.min(...inColumn.map((t) => t.position)) - 1024 : 1024
      return api.createTask({ ...input, position })
    },
    onSuccess: (task) => {
      qc.setQueryData<Task[]>(keys.tasks, (cur) => [...(cur ?? []), task])
      void qc.invalidateQueries({ queryKey: keys.tasks })
    },
    onError: (e) => toast.error('Couldn’t create the task', { description: errorText(e) }),
  })
}

export function useDeleteTask() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: api.deleteTask,
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: keys.tasks })
      const previous = qc.getQueryData<Task[]>(keys.tasks)
      qc.setQueryData<Task[]>(keys.tasks, (cur) => cur?.filter((t) => t.id !== id))
      return { previous }
    },
    onError: (e, _id, ctx) => {
      qc.setQueryData(keys.tasks, ctx?.previous)
      toast.error('Couldn’t delete the task', { description: errorText(e) })
    },
    onSuccess: () => toast.success('Task deleted'),
    onSettled: () => qc.invalidateQueries({ queryKey: keys.tasks }),
  })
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
