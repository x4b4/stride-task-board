import { describe, expect, it } from 'vitest'
import { withEstimate } from '../src/lib/estimate'
import type { Task } from '../src/lib/types'
import { customFreeTime, focusOrder, minutesFor, mostPressing, whatFits } from '../src/lib/whatNow'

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

  it('puts ready prerequisites of more urgent matching tasks first, through hidden links', () => {
    const early = task('urgent', { due_date: '2026-12-23', priority: 'high' })
    const hidden = task('hidden')
    const prerequisite = task('prerequisite', { priority: 'low' }, 25)
    const another = task('another', { due_date: '2026-12-24' }, 25)
    const waiting = new Map([[early.id, [hidden]], [hidden.id, [prerequisite]]])
    const choices = focusOrder([another, prerequisite, early], waiting, now)
    expect(ids(choices.tasks)).toEqual(['prerequisite', 'another'])
    expect(choices.promoted).toEqual(new Set(['prerequisite']))
    expect(ids(whatFits(choices.tasks, 30))).toEqual(['prerequisite'])
    // Stand-up and other callers keep the same ready-task priority rules.
    expect(ids(mostPressing([another, prerequisite, early], waiting, now))).toEqual(['another', 'prerequisite'])
  })

  it('does not use urgency of tasks outside the selection, or promote for equally urgent work', () => {
    const prerequisite = task('prerequisite', { priority: 'low' })
    const urgent = task('urgent', { due_date: '2026-12-22', priority: 'high' })
    const equal = task('equal', { priority: 'low' })
    const another = task('another')
    const choices = focusOrder([prerequisite, equal, another], new Map([[urgent.id, [prerequisite]], [equal.id, [prerequisite]]]), now)
    expect(ids(choices.tasks)).toEqual(['another', 'prerequisite'])
    expect(choices.promoted).toEqual(new Set())
  })

  it('does not recommend circular waits or finished tasks, even if they are overdue', () => {
    const loopA = task('a', { due_date: '2026-12-01' })
    const loopB = task('b')
    const done = task('done', { status: 'done', priority: 'high' })
    const ready = task('ready')
    const waiting = new Map([[loopA.id, [loopB]], [loopB.id, [loopA]], [done.id, [ready]]])
    const choices = focusOrder([loopA, loopB, done, ready], waiting, now)
    expect(ids(choices.tasks)).toEqual(['ready'])
    expect(choices.promoted).toEqual(new Set())
  })

  it('uses the strongest urgency when several matching tasks depend on one ready task', () => {
    const prerequisite = task('prerequisite', { priority: 'low' })
    const other = task('other', { priority: 'high' })
    const low = task('low', { priority: 'low' })
    const high = task('high', { due_date: '2026-12-24', priority: 'high' })
    const waiting = new Map([[low.id, [prerequisite]], [high.id, [prerequisite]]])
    const choices = focusOrder([low, other, prerequisite, high], waiting, now)
    expect(ids(choices.tasks)).toEqual(['prerequisite', 'other'])
    expect(choices.promoted).toEqual(new Set(['prerequisite']))
  })

  it('fills the time, passing over what is too long', () => {
    const tasks = [task('a', {}, 30), task('long', {}, 90), task('b', {}, 30), task('c', {}, 15)]
    expect(ids(whatFits(tasks, 60))).toEqual(['a', 'b'])
    expect(ids(whatFits(tasks, 120))).toEqual(['a', 'long'])
    expect(whatFits(tasks, 10)).toEqual([])
  })

  it('accepts exact custom budgets, never rounding up or allowing invalid time', () => {
    expect([customFreeTime('1'), customFreeTime(' 20 '), customFreeTime('90'), customFreeTime('480')]).toEqual([1, 20, 90, 480])
    for (const text of ['', '0', '-15', '1.5', '1e2', '481', '90 minutes', '5'.repeat(400)]) {
      expect(customFreeTime(text)).toBeUndefined()
    }
    const tasks = [task('a', {}, 25), task('b', {}, 15)]
    expect(ids(whatFits(tasks, customFreeTime('20')!))).toEqual(['b'])
  })

  it('counts a task with no estimate as one focus session', () => {
    expect(minutesFor(task('a'))).toBe(25)
    expect(minutesFor(task('b', {}, 180))).toBe(180)
  })
})
