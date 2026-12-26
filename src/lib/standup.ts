import type { Task, TeamMember } from './types'
import { mostPressing } from './whatNow'

export const NEXT_SHOWN = 3

export interface Turn {
  /** Null for the tasks nobody has. */
  member: TeamMember | null
  finished: Task[]
  doing: Task[]
  waiting: Task[]
  /** Not started and free to start, the most pressing first. */
  next: Task[]
}

/**
 * What each person has to say in a stand-up, in the order of the team, then the tasks nobody has.
 * A task with two people comes up for both. Anyone with nothing to say is left out.
 */
export function standupTurns(tasks: readonly Task[], finished: readonly Task[], members: readonly TeamMember[], waiting: ReadonlyMap<string, unknown>, now = new Date()): Turn[] {
  const pressing = mostPressing(tasks, waiting, now)
  const held = tasks.filter((t) => waiting.has(t.id)).sort((a, b) => a.position - b.position)
  const known = new Set(members.map((m) => m.id))
  return [...members, null].flatMap((member) => {
    const mine = (t: Task) => (member ? t.assignee_ids.includes(member.id) : !t.assignee_ids.some((id) => known.has(id)))
    const turn: Turn = {
      member,
      finished: finished.filter(mine),
      doing: pressing.filter((t) => t.status !== 'todo' && mine(t)),
      waiting: held.filter(mine),
      next: pressing.filter((t) => t.status === 'todo' && mine(t)),
    }
    return turn.finished.length + turn.doing.length + turn.waiting.length + turn.next.length > 0 ? [turn] : []
  })
}
