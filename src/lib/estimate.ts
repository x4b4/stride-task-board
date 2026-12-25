import { parseDescription, serializeDescription } from './checklist'
import type { Task, TimeFilter } from './types'

export const estimateOf = (task: Pick<Task, 'description'>) => parseDescription(task.description).estimate

export const timeFilterOf = (task: Pick<Task, 'description'>): TimeFilter => {
  const minutes = estimateOf(task)
  return minutes === undefined ? 'none' : minutes <= 30 ? 'short' : minutes <= 120 ? 'medium' : 'long'
}

/** All the time these tasks should take, in minutes. */
export const totalEstimate = (tasks: readonly Pick<Task, 'description'>[]) => tasks.reduce((sum, t) => sum + (estimateOf(t) ?? 0), 0)

/** The same description, with a different estimate or none. */
export function withEstimate(description: string | null, estimate: number | undefined): string | null {
  const { prose, items, repeat, waitsOn } = parseDescription(description)
  return serializeDescription(prose, items, repeat, waitsOn, estimate)
}
