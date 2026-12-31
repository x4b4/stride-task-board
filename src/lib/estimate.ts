import { changeDescription, parseDescription } from './checklist'
import { MAX_MINUTES } from './duration'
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
  return changeDescription(description, { estimate })
}

/** The same description, with more time spent on it. */
export function withMoreSpent(description: string | null, minutes: number): string | null {
  return changeDescription(description, { spent: Math.min(MAX_MINUTES, (parseDescription(description).spent ?? 0) + minutes) })
}

/** Known time remaining among these tasks. Don't count finished work or turn missing estimates into zero work. */
export function openWorkload(tasks: readonly Pick<Task, 'status' | 'description'>[]): { minutes: number; estimated: number; unestimated: number } {
  let minutes = 0
  let estimated = 0
  let unestimated = 0
  for (const task of tasks) {
    if (task.status === 'done') continue
    const estimate = estimateOf(task)
    if (estimate === undefined) unestimated++
    else {
      minutes += estimate
      estimated++
    }
  }
  return { minutes, estimated, unestimated }
}

/** Actual lifetime time recorded on these tasks, including completed ones. */
export function loggedTime(tasks: readonly Pick<Task, 'description'>[]): { minutes: number; logged: number } {
  let minutes = 0
  let logged = 0
  for (const task of tasks) {
    const spent = parseDescription(task.description).spent
    if (spent === undefined) continue
    minutes += spent
    logged++
  }
  return { minutes, logged }
}
