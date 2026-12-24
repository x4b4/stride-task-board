import { UNASSIGNED, type Task, type TaskPatch } from './types'

/** A sidebar row a card can be dropped on: a person, a label or "Nobody". */
export type DropSpot = `person:${string}` | `label:${string}`
export const NOBODY: DropSpot = `person:${UNASSIGNED}`

/** What dropping the task there changes. Null when it's already so, or nothing is being dragged. */
export function dropPatch(task: Task | null | undefined, spot: string | undefined): TaskPatch | null {
  if (!task || !spot) return null
  if (spot === NOBODY) return task.assignee_ids.length > 0 ? { assignee_ids: [] } : null
  const id = spot.slice(spot.indexOf(':') + 1)
  if (spot.startsWith('person:')) return task.assignee_ids.includes(id) ? null : { assignee_ids: [...task.assignee_ids, id] }
  return task.label_ids.includes(id) ? null : { label_ids: [...task.label_ids, id] }
}

/** The sidebar row at a point on screen, if any. */
export const spotAt = ({ x, y }: { x: number; y: number }): DropSpot | undefined =>
  document
    .elementsFromPoint(x, y)
    .find((el) => el.closest('[data-drop]'))
    ?.closest<HTMLElement>('[data-drop]')?.dataset.drop as DropSpot | undefined
