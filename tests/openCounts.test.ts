import { describe, expect, it } from 'vitest'
import { countText, openCounts } from '../src/lib/openCounts'
import { UNASSIGNED, type Status, type Task } from '../src/lib/types'

const task = (assignee_ids: string[], label_ids: string[], status: Status = 'todo', due_date: string | null = null) =>
  ({ assignee_ids, label_ids, status, due_date }) as unknown as Task

describe('open counts', () => {
  it('counts unfinished tasks for everyone and every label on them', () => {
    const counts = openCounts([
      task(['ava', 'leo'], ['bug']),
      task(['ava'], ['bug', 'design'], 'in_review', '2020-01-01'),
      task(['ava'], ['bug'], 'done', '2020-01-01'),
      task([], [], 'todo', '2999-01-01'),
    ])
    expect(Object.fromEntries(counts)).toEqual({
      ava: { open: 2, overdue: 1 },
      leo: { open: 1, overdue: 0 },
      bug: { open: 2, overdue: 1 },
      design: { open: 1, overdue: 1 },
      [UNASSIGNED]: { open: 1, overdue: 0 },
    })
  })
  it('says it in words', () => {
    expect(countText({ open: 3, overdue: 0 })).toBe('3 open')
    expect(countText({ open: 3, overdue: 1 })).toBe('3 open, 1 overdue')
  })
})
