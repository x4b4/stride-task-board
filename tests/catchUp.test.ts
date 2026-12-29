import { describe, expect, it } from 'vitest'
import { lateLabel, overdueTasks, stillToDecide, validCatchUpDate } from '../src/lib/catchUp'
import type { Task } from '../src/lib/types'

const now = new Date(2026, 11, 24, 9)
const task = (id: string, due_date: string | null, extra: Partial<Task> = {}) => ({ id, due_date, status: 'todo', position: 1, ...extra }) as Task
const ids = (tasks: Task[]) => tasks.map((t) => t.id)

describe('catching up', () => {
  const tasks = [task('late', '2026-12-23'), task('later', '2026-12-01'), task('today', '2026-12-24'), task('none', null), task('done', '2026-12-01', { status: 'done' }), task('tie', '2026-12-23', { position: 0 })]

  it('takes only overdue open tasks, longest overdue first', () => {
    expect(ids(overdueTasks(tasks, now))).toEqual(['later', 'tie', 'late'])
  })

  it('drops tasks once they are skipped, moved, finished or deleted, and keeps the order', () => {
    const start = ['later', 'tie', 'late']
    expect(ids(stillToDecide(start, ['tie'], tasks, now))).toEqual(['later', 'late'])
    const changed = [task('late', '2026-12-23'), task('later', '2026-12-25')]
    expect(ids(stillToDecide(start, [], changed, now))).toEqual(['late'])
    expect(ids(stillToDecide(start, [], tasks, now))).toEqual(start) // undone, so it is back in its place
  })

  it('leaves out tasks that became overdue after it was opened', () => {
    expect(stillToDecide([], [], tasks, now)).toEqual([])
  })

  it('accepts an exact local calendar day at or after today, without UTC shifting', () => {
    const lateAtNight = new Date(2026, 11, 24, 23, 59)
    expect(validCatchUpDate('2026-12-24', lateAtNight)).toBe(true)
    expect(validCatchUpDate('2027-01-06', lateAtNight)).toBe(true)
    expect(validCatchUpDate('2026-12-23', lateAtNight)).toBe(false)
    expect(validCatchUpDate('2026-12-24', new Date(2026, 11, 25, 0, 1))).toBe(false)
    for (const invalid of ['', '2027-02-29', '2027-13-01', '2027-01-1', '2027-01-06T01:00:00Z', '10000-01-01']) {
      expect(validCatchUpDate(invalid, lateAtNight)).toBe(false)
    }
    expect(validCatchUpDate('2028-02-29', lateAtNight)).toBe(true)
  })

  it('says how late a task is', () => {
    expect(lateLabel('2026-12-23', now)).toBe('1 day late')
    expect(lateLabel('2026-12-01', now)).toBe('23 days late')
  })
})
