import { matchesWords, normalizeSearch, searchFields, type SearchTask } from './taskSearch'

/** Keep the best title matches first, then look in the description and checklist. */
export function searchCommandTasks<T extends SearchTask>(tasks: readonly T[], query: string): T[] {
  const q = normalizeSearch(query)
  if (!q) return tasks.slice(0, 5)

  const words = q.split(' ')
  return tasks
    .flatMap((task) => {
      const { title, description } = searchFields(task)
      const rank = title === q ? 0
        : title.startsWith(q) ? 1
          : title.includes(q) ? 2
            : matchesWords(words, title) ? 3
              : matchesWords(words, title, description) ? 4
                : null
      return rank === null ? [] : [{ task, rank }]
    })
    // Array sort is stable: equal matches keep their input order.
    .sort((a, b) => a.rank - b.rank)
    .slice(0, 20)
    .map(({ task }) => task)
}
