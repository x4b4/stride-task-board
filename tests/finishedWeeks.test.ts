import { describe, expect, it } from 'vitest'
import { finishedWeeks, weekStarts, WEEKS } from '../src/lib/finishedWeeks'
import type { Task } from '../src/lib/types'

const now = new Date(2026, 11, 23, 10) // a Wednesday
const done = (id: string, at: Date) => ({ task: { id } as Task, at: at.toISOString() })
const ids = (weeks: Task[][]) => weeks.map((w) => w.map((t) => t.id).join(' '))

describe('finished by week', () => {
  it('ends with this week and starts on the local first day', () => {
    expect(weekStarts(0, now)).toHaveLength(WEEKS)
    expect(weekStarts(0, now).at(-1)).toEqual(new Date(2026, 11, 20))
    expect(weekStarts(1, now).at(-1)).toEqual(new Date(2026, 11, 21))
    expect(weekStarts(1, now)[0]).toEqual(new Date(2026, 10, 2)) // midnight, even across a clock change
  })
  it('puts each task in its week, up to the last minute', () => {
    const starts = weekStarts(1, now)
    const weeks = finishedWeeks(
      [done('now', now), done('monday', new Date(2026, 11, 21)), done('sunday', new Date(2026, 11, 20, 23, 59)), done('first', starts[0]), done('old', new Date(2026, 10, 1, 23, 59))],
      starts,
    )
    expect(ids(weeks)).toEqual(['first', '', '', '', '', '', 'sunday', 'now monday'])
  })
  it('gives eight empty weeks for an empty board', () => expect(ids(finishedWeeks([], weekStarts(0, now)))).toEqual(Array(WEEKS).fill('')))
})
