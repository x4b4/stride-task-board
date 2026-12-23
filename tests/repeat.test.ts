import { describe, expect, it } from 'vitest'
import { parseDescription, serializeDescription } from '../src/lib/checklist'
import { nextDue, nextTask, withRepeat } from '../src/lib/repeat'
import type { Task } from '../src/lib/types'

// A Tuesday.
const now = new Date(2026, 11, 22, 23, 30)

describe('the next date', () => {
  it.each([
    ['2026-12-22', 'day', '2026-12-23'],
    ['2026-12-25', 'weekday', '2026-12-28'],
    ['2026-12-22', 'week', '2026-12-29'],
    ['2026-12-22', '2 weeks', '2027-01-05'],
    ['2026-12-22', 'month', '2027-01-22'],
    // Finished early: the one after its own date, not a second for the same date.
    ['2026-12-30', 'week', '2027-01-06'],
    // Late: missed dates are skipped, and the weekday or day stays the same.
    ['2026-12-01', 'week', '2026-12-29'],
    ['2026-12-08', '2 weeks', '2027-01-05'],
    ['2026-10-30', 'month', '2026-12-30'],
    // Month ends.
    ['2027-01-31', 'month', '2027-02-28'],
    ['2027-02-28', 'month', '2027-03-31'],
    ['2027-01-30', 'month', '2027-02-28'],
    [null, 'week', '2026-12-29'],
  ] as const)('%s, every %s: %s', (due, repeat, expected) => {
    expect(nextDue(due, repeat, now)).toBe(expected)
  })
})

describe('the repeat line', () => {
  it('survives a round trip beside the text and the checklist', () => {
    const text = 'Notes.\n\n- [x] First\n\nRepeats every 2 weeks'
    const parsed = parseDescription(text)
    expect(parsed).toEqual({ prose: 'Notes.', items: [{ text: 'First', done: true }], repeat: '2 weeks' })
    expect(serializeDescription(parsed.prose, parsed.items, parsed.repeat)).toBe(text)
  })
  it('is only read when it is a line of its own', () => {
    for (const text of ['It repeats every week', 'Repeats every week or so', 'Repeats every blue moon'])
      expect(parseDescription(text)).toEqual({ prose: text, items: [], repeat: undefined })
  })
  it('can be added, changed and removed', () => {
    expect(withRepeat(null, 'day')).toBe('Repeats every day')
    expect(withRepeat('Hi\n\nRepeats every day', 'month')).toBe('Hi\n\nRepeats every month')
    expect(withRepeat('Repeats every day', undefined)).toBeNull()
  })
})

it('the next task keeps everything but the date, the ticks and the column', () => {
  const task = {
    id: 'a', title: 'Water plants', description: '- [x] Fern\n- [ ] Ivy\n\nRepeats every week', status: 'in_review', priority: 'high',
    due_date: '2026-12-22', position: 5, assignee_ids: ['m'], label_ids: ['l'], comment_count: 3,
  } as Task
  expect(nextTask(task, 'week', now)).toEqual({
    title: 'Water plants', description: '- [ ] Fern\n- [ ] Ivy\n\nRepeats every week', status: 'todo', priority: 'high',
    due_date: '2026-12-29', assignee_ids: ['m'], label_ids: ['l'],
  })
})
