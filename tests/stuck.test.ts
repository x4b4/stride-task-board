import { describe, expect, it } from 'vitest'
import { matchesFilters } from '../src/lib/filters'
import { maybeStuck, stuckFor, stuckLabel } from '../src/lib/stuck'
import { EMPTY_FILTERS, type Activity, type Status, type Task } from '../src/lib/types'

const now = new Date(2026, 11, 24, 12)
const ago = (days: number) => new Date(2026, 11, 24 - days, 12).toISOString()
const task = (status: Status, created = 30): Task => ({
  id: 'a', user_id: 'u', title: 'A', description: null, status, priority: 'normal', due_date: null, position: 1,
  created_at: ago(created), updated_at: ago(0), assignee_ids: [], label_ids: [], comment_count: 0,
})
const created = (days: number, status: Status = 'todo'): Activity => ({ id: `c${days}`, task_id: 'a', kind: 'created', meta: { status }, created_at: ago(days) })
const moved = (days: number, to: Status): Activity => ({ id: `m${days}`, task_id: 'a', kind: 'status_changed', meta: { to }, created_at: ago(days) })

describe('stuck tasks', () => {
  it('counts from the last move, whatever order the history is in', () => {
    expect(stuckFor(task('in_progress'), [moved(9, 'in_progress'), created(30)], now)).toBe(9)
    expect(stuckFor(task('in_review'), [created(30), moved(20, 'in_progress'), moved(6, 'in_review')], now)).toBeNull()
    expect(stuckFor(task('in_review'), [created(30), moved(20, 'in_progress'), moved(7, 'in_review')], now)).toBe(7)
  })
  it('counts from when it was added if it never moved', () => {
    expect(stuckFor(task('in_progress'), [created(8, 'in_progress')], now)).toBe(8)
  })
  it('ignores edits, and tasks that are not started or are done', () => {
    const edit: Activity = { ...moved(1, 'in_progress'), kind: 'title_changed', meta: {} }
    expect(stuckFor(task('in_progress'), [moved(9, 'in_progress'), edit], now)).toBe(9)
    expect(stuckFor(task('todo'), [created(30)], now)).toBeNull()
    expect(stuckFor(task('done'), [moved(30, 'done')], now)).toBeNull()
  })
  it('says nothing until the history has caught up with a move', () => {
    expect(stuckFor(task('in_review'), [moved(9, 'in_progress')], now)).toBeNull()
    expect(stuckFor(task('in_review'), [], now)).toBeNull()
  })
  it('reads the history only of started tasks a week old', () => {
    expect(maybeStuck([task('in_progress', 7), task('in_review', 6), task('todo'), task('done')], now)).toHaveLength(1)
  })
  it('words long waits in weeks', () => {
    expect([7, 13, 14, 27].map(stuckLabel)).toEqual(['Stuck 7 days', 'Stuck 13 days', 'Stuck 2 weeks', 'Stuck 3 weeks'])
  })
  it('filters alongside ready and waiting', () => {
    const only = { ...EMPTY_FILTERS, availability: ['stuck' as const] }
    const none = new Map(), stuck = new Map([['a', 9]])
    expect(matchesFilters(task('in_progress'), only, none, stuck)).toBe(true)
    expect(matchesFilters(task('in_progress'), only, none, none)).toBe(false)
    expect(matchesFilters(task('in_progress'), { ...only, availability: ['stuck', 'ready'] }, none, none)).toBe(true)
  })
})
