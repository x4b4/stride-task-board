import { describe, expect, it } from 'vitest'
import { finishedLoggedTime, finishedWeeks, timeLeft, weekStarts, WEEKS } from '../src/lib/finishedWeeks'
import type { Task } from '../src/lib/types'

const now = new Date(2026, 11, 23, 10) // a Wednesday
const done = (id: string, at: Date) => ({ task: { id } as Task, at: at.toISOString() })
const ids = (weeks: { task: Task; at: string }[][]) => weeks.map((w) => w.map(({ task }) => task.id).join(' '))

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
  it('keeps the recorded day and provenance on each entry', () => {
    const entry = { ...done('known', now), recorded: true }
    expect(finishedWeeks([entry], weekStarts(1, now)).at(-1)).toEqual([entry])
  })
  it('totals actual time only, leaving missing estimates and spent time distinct', () => {
    const entries = ['Spent 45m', 'Takes 2h', 'Takes 1h\nSpent 1h 30m', null, '```\nSpent 5h\n```']
      .map((description) => ({ task: { description } }))
    expect(finishedLoggedTime(entries)).toEqual({ minutes: 135, logged: 2 })
    expect(finishedLoggedTime(entries.filter((_, index) => index === 1 || index === 3))).toEqual({ minutes: 0, logged: 0 })
    expect(finishedLoggedTime([])).toEqual({ minutes: 0, logged: 0 })
  })
  it('gives eight empty weeks for an empty board', () => expect(ids(finishedWeeks([], weekStarts(0, now)))).toEqual(Array(WEEKS).fill('')))
})

describe('time left at the recent pace', () => {
  it('uses the last four full weeks, not this one or older ones', () => {
    expect(timeLeft(12, [9, 9, 9, 4, 4, 4, 4, 0])).toBe('about 3 weeks')
    expect(timeLeft(12, [9, 9, 9, 4, 4, 4, 4, 9])).toBe('about 3 weeks')
  })
  it('counts quiet weeks, but not the ones before the first finished task', () => {
    expect(timeLeft(6, [0, 0, 0, 0, 6, 0, 0, 0])).toBe('about 3 weeks')
    expect(timeLeft(6, [0, 0, 0, 0, 0, 2, 4, 1])).toBe('about 2 weeks')
  })
  it('rounds up and stops guessing far ahead', () => {
    expect(timeLeft(1, [0, 0, 0, 4, 4, 4, 4, 0])).toBe('about a week')
    expect(timeLeft(9, [0, 0, 0, 4, 4, 4, 4, 0])).toBe('about 3 weeks')
    expect(timeLeft(200, [0, 0, 0, 1, 1, 1, 1, 0])).toBe('more than 6 months')
  })
  it('says nothing without open tasks or enough finished ones', () => {
    expect(timeLeft(0, [4, 4, 4, 4, 4, 4, 4, 4])).toBeNull()
    expect(timeLeft(5, [0, 0, 0, 0, 0, 0, 0, 8])).toBeNull()
    expect(timeLeft(5, [0, 0, 0, 0, 0, 0, 8, 1])).toBeNull()
    expect(timeLeft(5, [0, 0, 0, 0, 0, 1, 1, 1])).toBeNull()
    expect(timeLeft(5, [3, 3, 3, 0, 0, 0, 0, 0])).toBeNull()
  })
})
