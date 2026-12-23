import { withoutIds } from './checklist'
import type { Task } from './types'

export type SearchTask = Pick<Task, 'title' | 'description'>

export const normalizeSearch = (text: string) => text.trim().toLowerCase().replace(/\s+/g, ' ')

export function searchFields(task: SearchTask) {
  return { title: normalizeSearch(task.title), description: normalizeSearch(withoutIds(task.description)) }
}

export const matchesWords = (words: string[], ...fields: string[]) =>
  words.every((word) => fields.some((field) => field.includes(word)))

/** Every word must occur, but the order and the field don't matter. */
export function matchesTaskSearch(task: SearchTask, query: string): boolean {
  const q = normalizeSearch(query)
  if (!q) return true
  const { title, description } = searchFields(task)
  return matchesWords(q.split(' '), title, description)
}
