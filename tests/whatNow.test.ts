import { describe, expect, it } from 'vitest'
import { withEstimate } from '../src/lib/estimate'
import type { Task } from '../src/lib/types'
import { minutesFor, mostPressing, whatFits } from '../src/lib/whatNow'

const now = new Date(2026, 11, 24, 9)
const task = (id: string, extra: Partial<Task> = {}, minutes?: number) => ({ id, due_date: null, status: 'todo', priority: 'normal', position: 1, description: withEstimate(null, minutes), ...extra }) as Task
const ids = (tasks: Task[]) => tasks.map((t) => t.id)

describe('what now', () => {
  it('puts late first, then today, soon, priority and what is furthest along', () => {
    const tasks = [
      task('far', { due_date: '2027-03-01' }), task('low', { priority: 'low' }), task('started', { status: 'in_progress' }), task('plain'), task('high', { priority: 'high' }),
      task('soon', { due_date: '2026-12-26', priority: 'low' }), task('today', { due_date: '2026-12-24', priority: 'low' }), task('late', { due_date: '2026-12-23' }), task('longest late', { due_date: '2026-12-01', priority: 'low' }),
    ]
    expect(ids(mostPressing(tasks, new Map(), now))).toEqual(['longest late', 'late', 'today', 'soon', 'high', 'started', 'far', 'plain', 'low'])
  })

  it('leaves out finished tasks and ones waiting on others', () => {
    expect(ids(mostPressing([task('done', { status: 'done' }), task('held'), task('free')], new Map([['held', []]]), now))).toEqual(['free'])
  })

  it('fills the time, passing over what is too long', () => {
    const tasks = [task('a', {}, 30), task('long', {}, 90), task('b', {}, 30), task('c', {}, 15)]
    expect(ids(whatFits(tasks, 60))).toEqual(['a', 'b'])
    expect(ids(whatFits(tasks, 120))).toEqual(['a', 'long'])
    expect(whatFits(tasks, 10)).toEqual([])
  })

  it('counts a task with no estimate as one focus session', () => {
    expect(minutesFor(task('a'))).toBe(25)
    expect(minutesFor(task('b', {}, 180))).toBe(180)
  })
})
