import { withoutIds } from './checklist'
import type { Task } from './types'

type SearchTask = Pick<Task, 'title' | 'description'>

const normalized = (text: string) => text.trim().toLowerCase().replace(/\s+/g, ' ')

/** Keep the best title matches first, then look in the description and checklist. */
export function searchCommandTasks<T extends SearchTask>(tasks: readonly T[], query: string): T[] {
  const q = normalized(query)
  if (!q) return tasks.slice(0, 5)

  const words = q.split(' ')
  return tasks
    .flatMap((task) => {
      const title = normalized(task.title)
      const description = normalized(withoutIds(task.description))
      const rank = title === q ? 0
        : title.startsWith(q) ? 1
          : title.includes(q) ? 2
            : words.every((word) => title.includes(word)) ? 3
              : words.every((word) => title.includes(word) || description.includes(word)) ? 4
                : null
      return rank === null ? [] : [{ task, rank }]
    })
    // Array sort is stable: equal matches keep their input order.
    .sort((a, b) => a.rank - b.rank)
    .slice(0, 20)
    .map(({ task }) => task)
}
