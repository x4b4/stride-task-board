import { addDays, format, isValid, parseISO } from 'date-fns'
import { GAP, topOf } from './position'
import { sortTasks, type Sort } from './sort'
import type { Priority, Status, Task, TaskPatch } from './types'

export type DueShift = -7 | -1 | 1 | 7

/** One change made to every selected task. Individual labels and people are added or removed, never replaced. */
export type BulkChange =
  | { status: Status }
  | { priority: Priority }
  | { due_date: string | null }
  | { shiftDueBy: DueShift }
  | { addLabel: string }
  | { addMember: string }
  | { removeLabel: string }
  | { removeMember: string }
  | { sortBy: Sort }
  | { dueDates: ReadonlyMap<string, string> }

export interface TaskEdit {
  task: Task
  patch: TaskPatch
}

/**
 * The edits a change needs, leaving out tasks it wouldn't alter. Moved tasks go to
 * the top of their new column in the order given, like a task finished in one click.
 * Reads each task from `all`: right after an undo, the selection on screen can still be the old one.
 */
export function bulkEdits(picked: Task[], change: BulkChange, all: Task[]): TaskEdit[] {
  const current = new Map(all.map((t) => [t.id, t]))
  const selected = picked.map((t) => current.get(t.id) ?? t)
  if ('status' in change) {
    const moving = selected.filter((t) => t.status !== change.status)
    const top = topOf(all, change.status)
    return moving.map((task, i) => ({ task, patch: { status: change.status, position: top - (moving.length - 1 - i) * GAP } }))
  }
  if ('sortBy' in change) {
    // The tasks trade the places they already have, so the ones that stay put aren't saved again.
    const places = selected.map((t) => t.position).sort((a, b) => a - b)
    const shared = new Set(places).size < places.length
    return sortTasks(selected, change.sortBy)
      .map((task, i) => ({ task, patch: { position: shared ? places[0] + i * GAP : places[i] } }))
      .filter(({ task, patch }) => patch.position !== task.position)
  }
  if ('dueDates' in change) {
    return selected.flatMap((task) => {
      const due_date = change.dueDates.get(task.id)
      return due_date && due_date !== task.due_date ? [{ task, patch: { due_date } }] : []
    })
  }
  const edits: TaskEdit[] = []
  for (const task of selected) {
    if ('priority' in change) {
      if (task.priority !== change.priority) edits.push({ task, patch: { priority: change.priority } })
    } else if ('due_date' in change) {
      if (task.due_date !== change.due_date) edits.push({ task, patch: { due_date: change.due_date } })
    } else if ('shiftDueBy' in change) {
      // Shift calendar dates, not timestamps; keep undated and finished work untouched.
      if (!task.due_date || task.status === 'done') continue
      const from = parseISO(task.due_date)
      if (!isValid(from) || format(from, 'yyyy-MM-dd') !== task.due_date) continue
      const next = addDays(from, change.shiftDueBy)
      if (next.getFullYear() < 1 || next.getFullYear() > 9999) continue
      edits.push({ task, patch: { due_date: format(next, 'yyyy-MM-dd') } })
    } else if ('addLabel' in change) {
      if (!task.label_ids.includes(change.addLabel)) edits.push({ task, patch: { label_ids: [...task.label_ids, change.addLabel] } })
    } else if ('removeLabel' in change) {
      if (task.label_ids.includes(change.removeLabel)) edits.push({ task, patch: { label_ids: task.label_ids.filter((id) => id !== change.removeLabel) } })
    } else if ('addMember' in change) {
      if (!task.assignee_ids.includes(change.addMember)) edits.push({ task, patch: { assignee_ids: [...task.assignee_ids, change.addMember] } })
    } else if (task.assignee_ids.includes(change.removeMember)) {
      edits.push({ task, patch: { assignee_ids: task.assignee_ids.filter((id) => id !== change.removeMember) } })
    }
  }
  return edits
}

/** The patch that puts back exactly the fields an edit changed. */
export const undoOf = ({ task, patch }: TaskEdit) =>
  Object.fromEntries(Object.keys(patch).map((k) => [k, task[k as keyof Task]])) as TaskPatch

export const countTasks = (n: number) => `${n} ${n === 1 ? 'task' : 'tasks'}`

/** Everything from the last ticked row to this one, in the order shown (Shift-click). */
export function rangeBetween(ids: string[], from: string | null, to: string): string[] {
  const a = from === null ? -1 : ids.indexOf(from)
  const b = ids.indexOf(to)
  if (a < 0 || b < 0) return [to]
  return ids.slice(Math.min(a, b), Math.max(a, b) + 1)
}
