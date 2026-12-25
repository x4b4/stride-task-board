import { parseDescription, serializeDescription } from './checklist'
import type { Task } from './types'

export const estimateOf = (task: Pick<Task, 'description'>) => parseDescription(task.description).estimate

/** All the time these tasks should take, in minutes. */
export const totalEstimate = (tasks: readonly Pick<Task, 'description'>[]) => tasks.reduce((sum, t) => sum + (estimateOf(t) ?? 0), 0)

/** The same description, with a different estimate or none. */
export function withEstimate(description: string | null, estimate: number | undefined): string | null {
  const { prose, items, repeat, waitsOn } = parseDescription(description)
  return serializeDescription(prose, items, repeat, waitsOn, estimate)
}
