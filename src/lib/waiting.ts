import { parseDescription, serializeDescription } from './checklist'
import type { Task } from './types'

/** Each unfinished task that can't start yet, with the unfinished tasks it waits on. Deleted ones no longer count. */
export function waitingTasks(tasks: readonly Task[]): Map<string, Task[]> {
  const open = new Map(tasks.filter((t) => t.status !== 'done').map((t) => [t.id, t]))
  const waiting = new Map<string, Task[]>()
  for (const task of open.values()) {
    const on = (parseDescription(task.description).waitsOn ?? []).flatMap((id) => (id !== task.id && open.get(id)) || [])
    if (on.length > 0) waiting.set(task.id, on)
  }
  return waiting
}

/** Tasks this one could wait on: unfinished, not picked yet, and not waiting on this one themselves. */
export function waitChoices(task: Task, tasks: readonly Task[], waiting: Map<string, Task[]>): Task[] {
  const taken = new Set([task.id, ...(waiting.get(task.id) ?? []).map((t) => t.id)])
  const held = new Set([task.id])
  for (let grew = true; grew; ) {
    grew = false
    for (const [id, on] of waiting) {
      if (held.has(id) || !on.some((t) => held.has(t.id))) continue
      held.add(id)
      grew = true
    }
  }
  return tasks.filter((t) => t.status !== 'done' && !taken.has(t.id) && !held.has(t.id))
}

/** Tasks waiting on this one. */
export const heldUpBy = (id: string, tasks: readonly Task[], waiting: Map<string, Task[]>): Task[] =>
  tasks.filter((t) => waiting.get(t.id)?.some((on) => on.id === id))

/** Tasks that can start once this one is finished. */
export function readyAfter(task: Task, tasks: readonly Task[]): Task[] {
  const waiting = waitingTasks(tasks)
  return heldUpBy(task.id, tasks, waiting).filter((t) => waiting.get(t.id)!.length === 1)
}

/** The same description, waiting on these tasks. */
export function withWaiting(description: string | null, ids: string[]): string | null {
  const { prose, items, repeat, estimate } = parseDescription(description)
  return serializeDescription(prose, items, repeat, ids, estimate)
}
