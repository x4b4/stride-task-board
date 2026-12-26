import type { Status, Task } from './types'

/**
 * Ignore case, ordinary separators and Latin accents, but keep marks in other scripts
 * and punctuation that changes a name or expression (C#, C++, node.js, 5%, !=, etc).
 */
export const titleKey = (title: string) => {
  const normalized = title.normalize('NFD').replace(/(\p{Script=Latin})\p{M}+/gu, '$1').normalize('NFC').toLowerCase()
  if (!/[\p{L}\p{N}]/u.test(normalized)) return ''
  return normalized.match(/[\p{L}\p{N}\p{M}]+(?:[.:?!][\p{L}\p{N}\p{M}]+)*|!={1,2}|[\p{S}#@/\\_%&*=|]+/gu)?.join(' ') ?? ''
}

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
