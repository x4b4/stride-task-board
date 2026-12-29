import { PRIORITY_META } from './constants'
import { formatDue } from './dates'
import { joinNames } from './nameList'
import type { Label, Task, TeamMember } from './types'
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

/** Same-title results already show status. Add only the other fields that differ in that group. */
export function commandTaskContext(
  tasks: readonly Task[],
  members: readonly TeamMember[],
  labels: readonly Label[],
): Map<string, string> {
  const groups = new Map<string, Task[]>()
  for (const task of tasks) {
    const key = JSON.stringify([normalizeSearch(task.title), task.status])
    const group = groups.get(key)
    if (group) group.push(task)
    else groups.set(key, [task])
  }
  const names = (ids: string[], options: readonly { id: string; name: string }[], empty: string) =>
    joinNames(options.filter((option) => ids.includes(option.id)).map((option) => option.name)) || empty
  const context = new Map<string, string>()
  for (const group of groups.values()) {
    if (group.length < 2) continue
    const rows = group.map((task) => [
      task.due_date ? 'Due ' + formatDue(task.due_date) : 'No date',
      names(task.assignee_ids, members, 'Nobody assigned'),
      names(task.label_ids, labels, 'No labels'),
      PRIORITY_META[task.priority].label + ' priority',
    ])
    const differing = rows[0].map((value, i) => rows.some((row) => row[i] !== value))
    group.forEach((task, i) => {
      const detail = rows[i].filter((_, j) => differing[j]).join(' · ')
      if (detail) context.set(task.id, detail)
    })
  }
  return context
}
