import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import * as api from '../lib/api'
import { bulkEdits, countTasks, undoOf, type BulkChange } from '../lib/bulk'
import { parseDescription, putStepBack, takeStep, type ChecklistItem } from '../lib/checklist'
import { STATUS_META } from '../lib/constants'
import { dueBefore } from '../lib/dateOrder'
import { formatDue } from '../lib/dates'
import { dropPatch, NOBODY, type DropSpot } from '../lib/dropOn'
import { columnEdgePosition, topOf, type ColumnEdge } from '../lib/position'
import { withMoreSpent } from '../lib/estimate'
import { exportScope } from '../lib/exportScope'
import { BOARD_SWAPPED_EVENT, clearFocusSession } from '../lib/focusTimer'
import { nextDue, nextTask, withRepeat } from '../lib/repeat'
import { copyTask, taskFromStep } from '../lib/taskCopy'
import { maybeStuck, stuckFor } from '../lib/stuck'
import { heldUpBy, readyAfter, waitingTasks } from '../lib/waiting'
import { listedTasks, type ListedTask } from '../lib/taskList'
import { finishedAt, maybeFinished, type FinishedDate } from '../lib/statusUpdate'
import { undoStack, type UndoEntry, type UndoResult } from '../lib/undo'
import type { Activity, Comment, Filters, Label, NewTask, Repeat, Status, Task, TaskPatch, TeamMember } from '../lib/types'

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

/** Tasks and comments the user deleted but can still undo. Hidden from refetches until the delete is final. */
const pendingDeletes = new Map<string, () => Promise<void>>()
/** Comments in the same wait, with the task each belongs to. */
const pendingComments = new Map<string, string>()
const fetchVisibleTasks = async () => {
  const hidden = [...pendingComments.values()]
  return (await api.fetchTasks())
    .filter((t) => !pendingDeletes.has(t.id))
    .map((t) => ({ ...t, comment_count: Math.max(0, t.comment_count - hidden.filter((id) => id === t.id).length) }))
}
const fetchVisibleComments = async (taskId: string) => (await api.fetchComments(taskId)).filter((c) => !pendingComments.has(c.id))

if (typeof window !== 'undefined') {
  // Leaving the page counts as "didn't undo".
  window.addEventListener('pagehide', () => [...pendingDeletes.values()].forEach((commit) => void commit()))
}

/** Finish old-board deletes before taking a replacement snapshot. One bulk delete can own several ids. */
export async function finishPendingDeletes() {
  while (pendingDeletes.size) await Promise.all([...new Set(pendingDeletes.values())].map((commit) => commit()))
}

// ---------------------------------------------------------------- reads

export const useTasks = () => useQuery({ queryKey: keys.tasks, queryFn: fetchVisibleTasks })
export const useMembers = () => useQuery({ queryKey: keys.members, queryFn: api.fetchMembers })
export const useLabels = () => useQuery({ queryKey: keys.labels, queryFn: api.fetchLabels })
export const useComments = (taskId: string) =>
  useQuery({ queryKey: keys.comments(taskId), queryFn: () => fetchVisibleComments(taskId) })
export const useActivity = (taskId: string) =>
  useQuery({ queryKey: keys.activity(taskId), queryFn: () => api.fetchActivity(taskId) })

/** The tasks finished since a moment and when, newest first. Reads the history of the ones that might have been, a few at a time. */
export function useFinishedSince(tasks: Task[], since: Date) {
  const maybe = maybeFinished(tasks, since)
  return useQuery({
    queryKey: ['finished', since.toISOString(), maybe.map((t) => `${t.id} ${t.updated_at}`)],
    queryFn: async () => {
      const found: ({ task: Task } & FinishedDate)[] = []
      for (let i = 0; i < maybe.length; i += 10) {
        const batch = maybe.slice(i, i + 10)
        const histories = await Promise.all(batch.map((t) => api.fetchActivity(t.id)))
        batch.forEach((task, n) => found.push({ task, ...finishedAt(task, histories[n]) }))
      }
      return found.filter((f) => new Date(f.at) >= since).sort((a, b) => b.at.localeCompare(a.at))
    },
  })
}

const historiesOf = (results: { data?: Activity[] }[]) => results.map((r) => r.data ?? [])

/** How many days each stuck task has sat in its column. Shares the history a task's details already load. */
export function useStuck(tasks: Task[]): Map<string, number> {
  const maybe = useMemo(() => maybeStuck(tasks), [tasks])
  const histories = useQueries({
    queries: maybe.map((t) => ({ queryKey: keys.activity(t.id), queryFn: () => api.fetchActivity(t.id) })),
    combine: historiesOf,
  })
  return useMemo(() => {
    const stuck = new Map<string, number>()
    maybe.forEach((task, i) => {
      const stood = stuckFor(task, histories[i] ?? [])
      if (stood !== null) stuck.set(task.id, stood)
    })
    return stuck
  }, [maybe, histories])
}

/** Capture the same board cache an optimistic edit uses, before React has necessarily rendered it. */
export function useExportSnapshot() {
  const qc = useQueryClient()
  return useCallback((ids: readonly string[], filters: Filters) => {
    const all = qc.getQueryData<Task[]>(keys.tasks) ?? []
    const members = qc.getQueryData<TeamMember[]>(keys.members) ?? []
    const labels = qc.getQueryData<Label[]>(keys.labels) ?? []
    const stuck = new Map<string, number>()
    if (filters.availability.includes('stuck')) {
      for (const task of maybeStuck(all)) {
        const days = stuckFor(task, qc.getQueryData<Activity[]>(keys.activity(task.id)) ?? [])
        if (days !== null) stuck.set(task.id, days)
      }
    }
    return { tasks: exportScope(ids, all, filters, stuck), all, members, labels }
  }, [qc])
}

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

// ---------------------------------------------------------------- undo

const changes = undoStack()
let boardRevision = 0
export const canUndo = () => changes.size > 0

const CHANGED = 'It has changed since.'
/** For the Undo button on a message. */
const undoAction = (entry: UndoEntry | undefined) => ({
  label: 'Undo',
  onClick: () => {
    if (entry?.run() === 'changed') toast('Couldn’t undo that', { description: CHANGED })
  },
})

/** Old actions and timers belong only to the old board, even if task ids are shared with a backup. */
function clearBoardActions() {
  boardRevision++
  for (const entry of changes.clear()) if (entry.toast !== undefined) toast.dismiss(entry.toast)
  finished.clear()
  clearFocusSession()
  window.dispatchEvent(new Event(BOARD_SWAPPED_EVENT))
}

/** Says the whole board was swapped, and offers the old one back. */
export function boardSwapped(message: string, putBack: () => boolean) {
  clearBoardActions()
  const undo = changes.add('Your board is back', () => {
    // A delayed delete on the new board is a new change even before it reaches storage.
    if (pendingDeletes.size || !putBack()) return 'changed'
    clearBoardActions()
    return 'undone'
  })
  undo.toast = toast.success(message, { action: undoAction(undo), duration: 15_000 })
}

/** Take back the last change, including ones that showed no message, such as a drag. */
export function undoLast() {
  const last = changes.undoLast()
  if (last?.entry.toast !== undefined) toast.dismiss(last.entry.toast)
  if (last?.result === 'told') return
  const title = !last ? 'Nothing to undo' : last.result === 'changed' ? 'Couldn’t undo that' : 'Undone'
  toast(title, { id: 'undo', description: last && (last.result === 'changed' ? `${last.entry.title}. ${CHANGED}` : last.entry.title) })
}

const same = (a: unknown, b: unknown) => (Array.isArray(a) && Array.isArray(b) ? [...a].sort().join() === [...b].sort().join() : a === b)

/** Whether a task still has what a change gave it. Its place in the column doesn't count if more than that changed. */
const stillHas = (task: Task, patch: TaskPatch) => {
  const fields = Object.keys(patch) as (keyof TaskPatch)[]
  return fields.every((k) => (k === 'position' && fields.length > 1) || same(task[k], patch[k]))
}

// ---------------------------------------------------------------- task writes

/** Repeating tasks finished on this visit, so reopening one can take its next one back. */
interface Finished {
  repeat: Repeat
  next?: Task
  reopened?: boolean
}
const finished = new Map<string, Finished>()

/** Adds the next one of a repeating task once the finished one is saved. */
function useAddNext() {
  const qc = useQueryClient()
  return useCallback(
    function add(task: Task, entry: Finished, quiet?: boolean) {
      if (entry.reopened || finished.get(task.id) !== entry) return // undone, or belongs to a replaced board
      const input = nextTask(task, entry.repeat)
      api.createTask({ ...input, position: topOf(qc.getQueryData<Task[]>(keys.tasks) ?? [], 'todo') }).then(
        (next) => {
          if (entry.reopened) return void api.deleteTask(next.id).then(() => qc.invalidateQueries({ queryKey: keys.tasks }))
          entry.next = next
          // A live update may have brought it in already.
          qc.setQueryData<Task[]>(keys.tasks, (cur = []) => (cur.some((t) => t.id === next.id) ? cur : [...cur, next]))
          void qc.invalidateQueries({ queryKey: keys.tasks })
          if (!quiet) toast.success(`Next one due ${formatDue(next.due_date!)}`, { description: next.title })
        },
        (e) =>
          toast.error('Couldn’t add the next one', {
            description: `${task.title}. ${errorText(e)}`,
            action: { label: 'Try again', onClick: () => add(task, entry) },
          }),
      )
    },
    [qc],
  )
}

/** Whether a next one is still exactly as it was added, apart from its place in the column. */
const untouched = (next: Task, now: Task | undefined) =>
  !!now && now.comment_count === 0 && (['title', 'description', 'status', 'priority', 'due_date', 'assignee_ids', 'label_ids'] as const).every((k) => String(now[k]) === String(next[k]))

interface UpdateOptions {
  /** The caller already says when the next one of a repeating task is due. */
  quietNext?: boolean
  errorTitle?: string
  /** Updates that share an id share one error message instead of stacking them. */
  errorId?: string
  /** This is part of a bigger change with its own undo, or is itself an undo. */
  noUndo?: boolean
  /** Called only after this particular write succeeds, even if its drawer has closed. */
  onSaved?: () => void
  /** Require this description to still match the backend before changing it. */
  compareDescription?: boolean
}

/**
 * Optimistic task update. The cache is patched synchronously (so a dropped card
 * never flickers back to its old column), then persisted; on failure the task
 * is rolled back and a toast explains what happened.
 */
export function useUpdateTask() {
  const qc = useQueryClient()
  const addNext = useAddNext()
  // Handlers live on the mutation, not on mutate(): those only run for the latest
  // call and are dropped when the component unmounts, which would lose the
  // rollback for a quick second drag or a save made while closing the drawer.
  const { mutate } = useMutation({
    mutationFn: (v: { id: string; patch: TaskPatch; previous: Task; repeats?: Finished; undo?: UndoEntry } & UpdateOptions) =>
      api.updateTask(v.id, v.patch, v.previous, v.compareDescription),
    onSuccess: (_d, { previous, repeats, quietNext, onSaved }) => {
      if (repeats) addNext(previous, repeats, quietNext)
      onSaved?.()
    },
    onError: (e, { id, patch, previous, repeats, undo, errorTitle, errorId }) => {
      if (repeats) finished.delete(id)
      undo?.forget()
      // Put back only the fields this change touched, so a newer edit survives.
      qc.setQueryData<Task[]>(keys.tasks, (cur) => cur?.map((t) => (t.id === id ? { ...t, ...undoOf({ task: previous, patch }) } : t)))
      toast.error(errorTitle ?? 'Couldn’t save your change', { id: errorId, description: `${errorText(e)} Change reverted.` })
    },
    onSettled: (_d, _e, v) => {
      // The last change in flight refreshes the board; earlier ones would undo newer optimistic edits.
      if (qc.isMutating() === 1) void qc.invalidateQueries({ queryKey: keys.tasks })
      void qc.invalidateQueries({ queryKey: keys.activity(v.id) })
    },
  })

  return useCallback(
    function update(id: string, patch: TaskPatch, opts?: UpdateOptions): UndoEntry | undefined {
      const list = qc.getQueryData<Task[]>(keys.tasks)
      const previous = list?.find((t) => t.id === id)
      if (!list || !previous) return
      const made = patch
      const undo = opts?.noUndo
        ? undefined
        : changes.add(previous.title, () => {
            const now = qc.getQueryData<Task[]>(keys.tasks)?.find((t) => t.id === id)
            if (!now) return 'gone'
            if (!stillHas(now, made)) return 'changed'
            update(id, undoOf({ task: previous, patch: made }), { ...opts, noUndo: true })
            return 'undone'
          })
      let tasks = list
      let repeats: Finished | undefined
      if (patch.status === 'done' && previous.status !== 'done') {
        // The repeat moves on to the next one, so finishing this again doesn't add a second.
        const { repeat } = parseDescription(previous.description)
        if (repeat) {
          repeats = { repeat }
          finished.set(id, repeats)
          patch = { ...patch, description: withRepeat(previous.description, undefined) }
        }
      } else if (patch.status && patch.status !== 'done' && previous.status === 'done') {
        const entry = finished.get(id)
        const { next } = entry ?? {}
        finished.delete(id)
        // Take the next one back, unless it has been worked on.
        if (entry && (!next || untouched(next, list.find((t) => t.id === next.id)))) {
          entry.reopened = true
          patch = { ...patch, description: withRepeat(previous.description, entry.repeat) }
          if (next) {
            tasks = list.filter((t) => t.id !== next.id)
            api.deleteTask(next.id).catch((e) => {
              void qc.invalidateQueries({ queryKey: keys.tasks })
              toast.error('Couldn’t remove the next one', { description: errorText(e) })
            })
          }
        }
      }
      void qc.cancelQueries({ queryKey: keys.tasks })
      qc.setQueryData<Task[]>(keys.tasks, tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)))
      mutate({ id, patch, previous, repeats, undo, ...opts })
      return undo
    },
    [qc, mutate],
  )
}

/** Add focused minutes to a task. False when it isn't there or has no room for them. */
export function useAddSpent() {
  const qc = useQueryClient()
  const update = useUpdateTask()
  return useCallback(
    (id: string, minutes: number): boolean => {
      const task = qc.getQueryData<Task[]>(keys.tasks)?.find((t) => t.id === id)
      const description = task && withMoreSpent(task.description, minutes)
      if (!description || description.length > 5000) return false
      update(id, { description }, { noUndo: true, errorTitle: 'Couldn’t save the time spent' })
      return true
    },
    [qc, update],
  )
}

/** Move a card within its current column, without changing any task fields besides its position. */
export function useMoveToColumnEdge() {
  const qc = useQueryClient()
  const update = useUpdateTask()
  return useCallback(
    (task: Task, edge: ColumnEdge) => {
      const tasks = qc.getQueryData<Task[]>(keys.tasks) ?? []
      const current = tasks.find((t) => t.id === task.id)
      if (!current || current.status !== task.status || current.status === 'done') return
      const position = columnEdgePosition(tasks, current, edge)
      if (position === undefined) return
      const undo = update(task.id, { position }, { errorTitle: 'Couldn’t move the task' })
      if (!undo) return
      undo.toast = toast.success(`Moved to ${edge === 'top' ? 'top' : 'bottom'}`, { description: current.title, action: undoAction(undo) })
    },
    [qc, update],
  )
}

/** What a new date gets wrong, if anything. */
function clash(id: string, tasks: Task[]): string | undefined {
  const waiting = waitingTasks(tasks)
  const task = tasks.find((t) => t.id === id)
  const late = task && dueBefore(task, waiting.get(id))
  if (late) return `Too early: waits on ${late.title}`
  const after = heldUpBy(id, tasks, waiting).filter((t) => task?.due_date && t.due_date && t.due_date < task.due_date)
  return after.length > 0 ? `${after.length === 1 ? after[0].title : countTasks(after.length)} now due too early` : undefined
}

/** Give a task a new due date without opening it, with an undo. */
export function useReschedule() {
  const qc = useQueryClient()
  const update = useUpdateTask()
  return useCallback(
    (task: Task, due: string | null) => {
      const undo = update(task.id, { due_date: due }, { errorTitle: 'Couldn’t change the due date' })
      const id = toast.success(due ? `Due ${formatDue(due)}` : 'Due date removed', { description: [task.title, clash(task.id, qc.getQueryData<Task[]>(keys.tasks) ?? [])].filter(Boolean).join(' · '), action: undoAction(undo) })
      if (undo) undo.toast = id
    },
    [qc, update],
  )
}

/** Give a task the person or label it was dropped on, with an undo. */
export function useDropOn() {
  const qc = useQueryClient()
  const update = useUpdateTask()
  return useCallback(
    (task: Task, spot: DropSpot) => {
      const patch = dropPatch(task, spot)
      if (!patch) return
      const named = (key: readonly string[], prefix: string) => qc.getQueryData<{ id: string; name: string }[]>(key)?.find((x) => prefix + x.id === spot)?.name
      const person = named(keys.members, 'person:')
      const undo = update(task.id, patch)
      const id = toast.success(spot === NOBODY ? 'Assigned to nobody' : person ? `Assigned to ${person}` : `Labeled ${named(keys.labels, 'label:')}`, {
        description: task.title,
        action: undoAction(undo),
      })
      if (undo) undo.toast = id
    },
    [qc, update],
  )
}

/** Save what dragging a task to another list group changes, with an undo. */
export function useMoveToGroup() {
  const qc = useQueryClient()
  const update = useUpdateTask()
  const setStatus = useSetStatus()
  const reschedule = useReschedule()
  return useCallback(
    (task: Task, patch: TaskPatch, group: string) => {
      if (patch.status && Object.keys(patch).length === 1) return setStatus(task, patch.status)
      if (patch.due_date !== undefined && Object.keys(patch).length === 1) return reschedule(task, patch.due_date)
      const undo = update(task.id, patch)
      const early = patch.due_date ? clash(task.id, qc.getQueryData<Task[]>(keys.tasks) ?? []) : undefined
      const id = toast.success(`Moved to ${group}`, { description: [task.title, early].filter(Boolean).join(' · '), action: undoAction(undo) })
      if (undo) undo.toast = id
    },
    [qc, update, setStatus, reschedule],
  )
}

/** Make one change to several tasks, with a single message and a single undo. */
export function useBulkUpdate() {
  const qc = useQueryClient()
  const update = useUpdateTask()
  return useCallback(
    (tasks: Task[], change: BulkChange, done: string) => {
      const edits = bulkEdits(tasks, change, qc.getQueryData<Task[]>(keys.tasks) ?? [])
      if (edits.length === 0) {
        toast('Nothing to change', { description: `Already ${done}.` })
        return
      }
      const opts = { errorTitle: 'Some tasks couldn’t be saved', errorId: `bulk-${Date.now()}`, quietNext: true, noUndo: true }
      edits.forEach((e) => update(e.task.id, e.patch, opts))
      const message = 'sortBy' in change ? done[0].toUpperCase() + done.slice(1) : `${countTasks(edits.length)} ${done}`
      const undo = changes.add(message, () => {
        const now = new Map(qc.getQueryData<Task[]>(keys.tasks)?.map((t) => [t.id, t]))
        const left = edits.filter((e) => now.has(e.task.id))
        const back = left.filter((e) => stillHas(now.get(e.task.id)!, e.patch))
        back.forEach((e) => update(e.task.id, undoOf(e), opts))
        return back.length ? 'undone' : left.length ? 'changed' : 'gone'
      })
      undo.toast = toast.success(message, { action: undoAction(undo) })
    },
    [qc, update],
  )
}

/** Move a task to the top of another column, with an undo that restores its exact place. */
export function useSetStatus() {
  const qc = useQueryClient()
  const update = useUpdateTask()
  return useCallback(
    (task: Task, status: Status) => {
      if (status === task.status) return
      const repeat = status === 'done' ? parseDescription(task.description).repeat : undefined
      const tasks = qc.getQueryData<Task[]>(keys.tasks) ?? []
      const ready = status === 'done' ? readyAfter(task, tasks) : []
      const undo = update(task.id, { status, position: topOf(tasks, status) }, { quietNext: true })
      const id = toast.success(status === 'done' ? 'Task completed' : task.status === 'done' ? `Moved back to ${STATUS_META[status].label}` : `Moved to ${STATUS_META[status].label}`, {
        description: [
          task.title,
          repeat && `Next one due ${formatDue(nextDue(task.due_date, repeat))}`,
          ready.length > 0 && `Ready to start: ${ready.length === 1 ? ready[0].title : countTasks(ready.length)}`,
        ].filter(Boolean).join(' · '),
        action: undoAction(undo),
      })
      if (undo) undo.toast = id
    },
    [qc, update],
  )
}

/** Mark a task done, or reopen it, in one click. */
export function useToggleDone() {
  const setStatus = useSetStatus()
  return useCallback((task: Task) => setStatus(task, task.status === 'done' ? 'todo' : 'done'), [setStatus])
}

export function useDuplicateTask() {
  const { mutateAsync, isPending } = useCreateTask()
  const duplicate = useCallback(
    // A promise, because the menu this is called from has closed by the time the copy is saved.
    (task: Task, onCopied?: (copy: Task) => void) =>
      mutateAsync(copyTask(task)).then(
        (copy) => {
          toast.success('New To Do copy', { description: 'Checklist, due date and repeat reset.' })
          onCopied?.(copy)
        },
        () => {}, // useCreateTask has already said so
      ),
    [mutateAsync],
  )
  return { duplicate, isPending }
}

export function useCreateTask() {
  const qc = useQueryClient()
  const remove = useDeleteTasks()
  return useMutation({
    // New tasks go to the top of their column.
    mutationFn: (input: NewTask) =>
      api.createTask({ ...input, position: topOf(qc.getQueryData<Task[]>(keys.tasks) ?? [], input.status) }),
    onSuccess: (task) => {
      qc.setQueryData<Task[]>(keys.tasks, (cur) => [...(cur ?? []), task])
      changes.add(task.title, () => undoCreate([task], qc.getQueryData<Task[]>(keys.tasks), remove))
      void qc.invalidateQueries({ queryKey: keys.tasks })
    },
    onError: (e) => toast.error('Couldn’t create the task', { description: errorText(e) }),
  })
}

/** Removes tasks that were just added, unless they've been worked on. */
function undoCreate(created: Task[], now: Task[] = [], remove: (tasks: Task[], noUndo: boolean) => void): UndoResult {
  const left = created.filter((t) => now.some((n) => n.id === t.id))
  if (left.length === 0) return 'gone'
  if (!left.every((t) => untouched(t, now.find((n) => n.id === t.id)))) return 'changed'
  remove(left, true)
  return 'told'
}

/**
 * Create a whole list of tasks, with one message and one undo. Returns the ones that
 * couldn't be saved, so the caller can offer them again without repeating the rest.
 */
export function useCreateTasks() {
  const qc = useQueryClient()
  const remove = useDeleteTasks()
  const [saving, setSaving] = useState(false)
  const create = useCallback(
    async (list: ListedTask[], status: Status): Promise<ListedTask[]> => {
      setSaving(true)
      const inputs = listedTasks(list, status, qc.getQueryData<Task[]>(keys.tasks) ?? [])
      const created: Task[] = []
      const unsaved: ListedTask[] = []
      // A few at a time: quick for a long list, without a burst of requests.
      for (let i = 0; i < inputs.length; i += 5) {
        const results = await Promise.allSettled(inputs.slice(i, i + 5).map((input) => api.createTask(input)))
        results.forEach((r, j) => (r.status === 'fulfilled' ? created.push(r.value) : unsaved.push(list[i + j])))
      }
      if (created.length > 0) {
        // A live update may have brought some of them in already.
        qc.setQueryData<Task[]>(keys.tasks, (cur = []) => [...cur, ...created.filter((t) => !cur.some((c) => c.id === t.id))])
        void qc.invalidateQueries({ queryKey: keys.tasks })
        const undo = changes.add(countTasks(created.length), () => undoCreate(created, qc.getQueryData<Task[]>(keys.tasks), remove))
        // The list stays open if a write failed; keep its Retry/Add button clear on a phone.
        undo.toast = toast.success(`${countTasks(created.length)} added`, { action: undoAction(undo), position: unsaved.length ? 'top-right' : undefined })
      }
      setSaving(false)
      return unsaved
    },
    [qc, remove],
  )
  return { create, saving }
}

/** Turn a checklist step into a task of its own, with one undo for both halves. */
export function useStepToTask() {
  const qc = useQueryClient()
  const update = useUpdateTask()
  const remove = useDeleteTasks()
  return useCallback(
    async (parent: Task, index: number, step: ChecklistItem) => {
      const tasks = () => qc.getQueryData<Task[]>(keys.tasks) ?? []
      const revision = boardRevision
      let task: Task
      try {
        task = await api.createTask({ ...taskFromStep(parent, step.text), position: topOf(tasks(), 'todo') })
      } catch (e) {
        toast.error('Couldn’t create the task', { description: errorText(e) })
        return
      }
      if (revision !== boardRevision) return
      // Keep the saved task if the parent or step has since changed.
      qc.setQueryData<Task[]>(keys.tasks, (cur = []) => (cur.some((t) => t.id === task.id) ? cur : [...cur, task]))
      const current = tasks().find((t) => t.id === parent.id)
      const countStep = (description: string | null) => parseDescription(description).items.filter((item) => item.text === step.text).length
      const taken = current && takeStep(current.description, index, step.text)
      if (!current || !taken || countStep(current.description) !== countStep(parent.description) || parseDescription(current.description).items[taken.index]?.done !== step.done) {
        toast('Task created; checklist unchanged', { description: task.title })
        return
      }

      // Offer the combined Undo only when both halves were saved. If removal fails,
      // retain the new task and original step instead of claiming the step moved.
      const remaining = countStep(taken.description)
      update(parent.id, { description: taken.description }, {
        noUndo: true,
        errorTitle: 'Task created; checklist unchanged',
        compareDescription: true,
        onSaved: () => {
          if (revision !== boardRevision) return
          const undo = changes.add(step.text, () => {
            const now = tasks().find((t) => t.id === parent.id)
            const copy = tasks().find((t) => t.id === task.id)
            if (!copy) return 'gone'
            if (!now || !untouched(task, copy) || countStep(now.description) !== remaining) return 'changed'
            const restored = putStepBack(now.description, taken.index, step)
            if ((restored?.length ?? 0) > 5000) return 'changed'
            // Restore before removing the only other copy. If the save fails or the
            // new task changes while it is in flight, keep the task.
            update(parent.id, { description: restored }, {
              noUndo: true,
              errorTitle: 'Couldn’t restore the step; task kept',
              compareDescription: true,
              onSaved: () => {
                if (revision !== boardRevision) return
                const savedParent = tasks().find((t) => t.id === parent.id)
                const savedCopy = tasks().find((t) => t.id === task.id)
                if (!savedParent || countStep(savedParent.description) !== remaining + 1 || !untouched(task, savedCopy)) {
                  toast('Task kept', { description: 'The checklist or task has changed.' })
                  return
                }
                remove([task], true)
              },
            })
            return 'told'
          })
          undo.toast = toast.success('Now its own task', { description: task.title, action: undoAction(undo) })
        },
      })
    },
    [qc, update, remove],
  )
}

const UNDO_MS = 6000

/**
 * Delete with undo. The tasks disappear at once, but the real delete (which also
 * removes their comments and history) only runs when the undo window closes.
 */
export function useDeleteTasks() {
  const qc = useQueryClient()
  return useCallback(
    (tasks: Task[], noUndo = false) => {
      if (tasks.length === 0) return
      const ids = new Set(tasks.map((t) => t.id))
      const restore = (list: Task[]) => {
        list.forEach((t) => pendingDeletes.delete(t.id))
        qc.setQueryData<Task[]>(keys.tasks, (cur) => cur && [...cur, ...list.filter((t) => !cur.some((c) => c.id === t.id))])
        void qc.invalidateQueries({ queryKey: keys.tasks })
      }
      let committed = false
      let completion: Promise<void> | undefined
      const commit = (): Promise<void> => {
        if (completion) return completion // every task here shares this in-flight deletion
        if (committed) return Promise.resolve() // already undone
        committed = true
        undo?.forget()
        clearTimeout(timer)
        toast.dismiss(toastId) // hovering pauses the toast; don't offer an undo that's too late
        completion = Promise.all(tasks.map((task) => api.deleteTask(task.id).then(
          () => { pendingDeletes.delete(task.id) },
          (e) => {
            restore([task])
            toast.error('Couldn’t delete the task', { id: `delete-${tasks[0].id}`, description: errorText(e) })
          },
        ))).then(() => undefined)
        return completion
      }
      const bringBack = () => {
        if (committed) return
        committed = true
        undo?.forget()
        clearTimeout(timer)
        restore(tasks)
      }
      const undo = noUndo
        ? undefined
        : changes.add(tasks.length === 1 ? tasks[0].title : countTasks(tasks.length), () => {
            bringBack()
            return 'undone'
          })
      const timer = setTimeout(commit, UNDO_MS)
      ids.forEach((id) => pendingDeletes.set(id, commit))
      void qc.cancelQueries({ queryKey: keys.tasks })
      qc.setQueryData<Task[]>(keys.tasks, (cur) => cur?.filter((t) => !ids.has(t.id)))
      const toastId = toast(tasks.length === 1 ? 'Task deleted' : `${countTasks(tasks.length)} deleted`, {
        description: tasks.length === 1 ? tasks[0].title : undefined,
        duration: UNDO_MS - 500,
        action: { label: 'Undo', onClick: bringBack },
      })
      if (undo) undo.toast = toastId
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
    // Keep the comment box and retry button clear even on a short screen.
    onError: (e) => toast.error('Couldn’t post comment', { description: errorText(e), position: 'top-right' }),
  })
}

/** Delete with undo. Like a task, the comment is only really removed when the undo window closes. */
export function useDeleteComment(taskId: string) {
  const qc = useQueryClient()
  return useCallback(
    (comment: Comment) => {
      if (pendingDeletes.has(comment.id)) return
      const count = (by: number) =>
        qc.setQueryData<Task[]>(keys.tasks, (cur) => cur?.map((t) => (t.id === taskId ? { ...t, comment_count: Math.max(0, t.comment_count + by) } : t)))
      const settle = () => {
        pendingDeletes.delete(comment.id)
        pendingComments.delete(comment.id)
        void qc.invalidateQueries({ queryKey: keys.comments(taskId) })
        // A refetch now could briefly take back an edit that's still saving.
        if (qc.isMutating() === 0) void qc.invalidateQueries({ queryKey: keys.tasks })
      }
      const restore = () => {
        settle()
        qc.setQueryData<Comment[]>(keys.comments(taskId), (cur) => cur && [...cur.filter((c) => c.id !== comment.id), comment])
        count(1)
      }
      let completion: Promise<void> | undefined
      let undone = false
      const commit = (): Promise<void> => {
        if (undone) return Promise.resolve()
        if (completion) return completion
        undo.forget()
        clearTimeout(timer)
        toast.dismiss(undo.toast)
        completion = api.deleteComment(comment.id).then(settle, (e) => {
          restore()
          toast.error('Couldn’t delete the comment', { description: errorText(e) })
        })
        return completion
      }
      const undo = changes.add('Your comment is back', () => {
        if (completion) return 'gone'
        undone = true
        clearTimeout(timer)
        restore()
        return 'undone'
      })
      const timer = setTimeout(commit, UNDO_MS)
      pendingDeletes.set(comment.id, commit)
      pendingComments.set(comment.id, taskId)
      void qc.cancelQueries({ queryKey: keys.comments(taskId) })
      void qc.cancelQueries({ queryKey: keys.tasks })
      qc.setQueryData<Comment[]>(keys.comments(taskId), (cur) => cur?.filter((c) => c.id !== comment.id))
      count(-1)
      undo.toast = toast('Comment deleted', { duration: UNDO_MS - 500, action: undoAction(undo) })
    },
    [qc, taskId],
  )
}
