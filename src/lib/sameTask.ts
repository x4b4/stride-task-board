import type { Status, Task } from './types'

/** A title without its capitals, accents, spacing and punctuation. Empty when nothing else is left. */
export const titleKey = (title: string) =>
  title.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/[\p{L}\p{N}]+/gu)?.join(' ') ?? ''

/**
 * Finds the task on the board with the same title, unfinished ones first. A finished one only counts
 * for a task that's finished too: doing something again is a new task.
 */
export function sameTitles(tasks: Task[]): (title: string, status: Status) => Task | undefined {
  const open = new Map<string, Task>()
  const done = new Map<string, Task>()
  for (const task of tasks) {
    const key = titleKey(task.title)
    const map = task.status === 'done' ? done : open
    if (key && !map.has(key)) map.set(key, task)
  }
  return (title, status) => {
    const key = titleKey(title)
    return open.get(key) ?? (status === 'done' ? done.get(key) : undefined)
  }
}
