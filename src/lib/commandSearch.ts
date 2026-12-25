import { matchesWords, normalizeSearch, searchFields, type SearchTask } from './taskSearch'

/** Keep all matching tasks, best title matches first, then descriptions and checklists. */
export function rankTaskMatches<T extends SearchTask>(tasks: readonly T[], query: string): T[] {
  const q = normalizeSearch(query)
  if (!q) return [...tasks]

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
    .map(({ task }) => task)
}

/** Keep the command menu short; a full picker can use rankTaskMatches instead. */
export function searchCommandTasks<T extends SearchTask>(tasks: readonly T[], query: string): T[] {
  return rankTaskMatches(tasks, query).slice(0, normalizeSearch(query) ? 20 : 5)
}
