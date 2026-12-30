import { describe, expect, it } from 'vitest'
import { withEstimate } from '../src/lib/estimate'
import { earliestPlanDate, planDates, planStartDate } from '../src/lib/planDates'
import type { Task } from '../src/lib/types'

const thursday = new Date(2026, 11, 24, 9)
const task = (id: string, minutes?: number, extra: Partial<Task> = {}) =>
  ({ id, due_date: null, status: 'todo', priority: 'normal', position: 1, assignee_ids: [], description: withEstimate(null, minutes), ...extra }) as Task
const plan = (planning: Task[], { others = [] as Task[], waiting = {} as Record<string, Task[]>, perDay = 240, now = thursday, startOn = undefined as string | undefined } = {}) =>
  Object.fromEntries(planDates(planning, [...planning, ...others], new Map(Object.entries(waiting)), perDay, now, startOn))

describe('planning dates', () => {
  it('fills each weekday in turn and skips the weekend', () => {
    expect(plan([task('a', 180), task('b', 120), task('c', 180), task('d', 60)]))
      .toEqual({ a: '2026-12-24', b: '2026-12-25', c: '2026-12-28', d: '2026-12-24' })
  })

  it('works around dated and late tasks, but not finished ones', () => {
    const others = [task('late', 120, { due_date: '2026-12-01' }), task('today', 60, { due_date: '2026-12-24' }), task('done', 240, { due_date: '2026-12-25', status: 'done' })]
    expect(plan([task('a', 120), task('b', 60)], { others })).toEqual({ a: '2026-12-25', b: '2026-12-24' })
  })

  it('gives each person their own day', () => {
    const [ava, leo, both] = [{ assignee_ids: ['ava'] }, { assignee_ids: ['leo'] }, { assignee_ids: ['ava', 'leo'] }]
    expect(plan([task('a', 240, ava), task('l', 240, leo), task('both', 60, both), task('a2', 60, ava)]))
      .toEqual({ a: '2026-12-24', l: '2026-12-24', both: '2026-12-25', a2: '2026-12-25' })
  })

  it('puts a task no earlier than what it waits on', () => {
    const first = task('first', 240)
    const dated = task('dated', 30, { due_date: '2026-12-29' })
    expect(plan([task('next', 60), first, task('after', 30)], { others: [dated], waiting: { next: [first], after: [dated] } }))
      .toEqual({ first: '2026-12-24', next: '2026-12-25', after: '2026-12-29' })
  })

  it('leaves circular waits and their dependents undated, but plans independent tasks', () => {
    const [a, b, c, ready] = ['a', 'b', 'c', 'ready'].map((id) => task(id, 30))
    expect(plan([a, b, c, ready], { waiting: { a: [b], b: [a], c: [b] } })).toEqual({ ready: '2026-12-24' })
  })

  it('does not give a filtered task a date before a hidden undated prerequisite', () => {
    const outside = task('outside', 30)
    const a = task('a', 30)
    expect(plan([task('b', 30), a, task('ready')], {
      others: [outside], waiting: { a: [outside], b: [a] },
    })).toEqual({ ready: '2026-12-24' })
  })

  it('does not date an undated task in a loop through a dated task', () => {
    const a = task('a', 30)
    const b = task('b', 30, { due_date: '2026-12-29' })
    expect(plan([a, task('ready')], {
      others: [b], waiting: { a: [b], b: [a] },
    })).toEqual({ ready: '2026-12-24' })
  })

  it('considers dates of transitive prerequisites even if their dependent already has a date', () => {
    const early = task('early', 30, { due_date: '2026-12-24' })
    const late = task('late', 30, { due_date: '2026-12-29' })
    expect(plan([task('a', 30)], {
      others: [early, late], waiting: { a: [early], early: [late] },
    })).toEqual({ a: '2026-12-29' })
  })

  it('gives a long task a day of its own, and counts 25 minutes when no time is set', () => {
    expect(plan([task('small'), task('long', 600), task('other')], { perDay: 120 })).toEqual({ small: '2026-12-24', long: '2026-12-25', other: '2026-12-24' })
    expect(plan(['a', 'b', 'c'].map((id) => task(id)), { perDay: 60 })).toEqual({ a: '2026-12-24', b: '2026-12-24', c: '2026-12-25' })
  })

  it('starts with the next weekday after noon', () => {
    expect(plan([task('a')], { now: new Date(2026, 11, 24, 12) })).toEqual({ a: '2026-12-25' })
    expect(plan([task('a')], { now: new Date(2026, 11, 25, 15) })).toEqual({ a: '2026-12-28' })
  })
})

describe('choosing the planning start', () => {
  it('validates exact local dates and the existing after-noon lower bound', () => {
    expect(earliestPlanDate(thursday)).toBe('2026-12-24')
    expect(earliestPlanDate(new Date(2026, 11, 24, 12))).toBe('2026-12-25')
    expect(planStartDate('2028-02-29', thursday)).toEqual(new Date(2028, 1, 29))
    for (const invalid of ['', '2026-02-30', '2027-02-29', '2026-12-23', '0000-01-01', '10000-01-01']) {
      expect(planStartDate(invalid, thursday)).toBeNull()
      expect(plan([task('a')], { startOn: invalid })).toEqual({})
    }
    expect(planStartDate('2026-12-24', new Date(2026, 11, 24, 12))).toBeNull()
  })

  it('starts on or after the chosen date, skipping weekends and existing work', () => {
    const first = task('first', 120)
    const next = task('next', 120)
    const dated = task('dated', 240, { due_date: '2026-12-28' })
    expect(plan([next, first], { others: [dated], waiting: { next: [first] }, perDay: 120, startOn: '2026-12-26' }))
      .toEqual({ first: '2026-12-29', next: '2026-12-30' })
    expect(plan([task('a'), task('b')], { perDay: 25, startOn: '9999-12-31' })).toEqual({ a: '9999-12-31' })
  })
})
