import { describe, expect, it } from 'vitest'
import { exportScope } from '../src/lib/exportScope'
import { EMPTY_FILTERS, type Task } from '../src/lib/types'

const task = (id: string, fields: Partial<Task> = {}): Task => ({
  id, user_id: 'guest', title: 'Visible ' + id, description: null, status: 'todo', priority: 'normal',
  due_date: '2027-01-05', position: 0, created_at: '', updated_at: '', assignee_ids: [], label_ids: [], comment_count: 0,
  ...fields,
})

describe('click-time export scope', () => {
  it('refreshes values, keeps clicked order without duplicates, and omits removed or newly unmatching tasks', () => {
    const a = task('a', { due_date: '2025-12-31' })
    const b = task('b', { title: 'Visible renamed', priority: 'high' })
    const hidden = task('c', { title: 'Confidential' })
    const current = [a, b, hidden, task('new')]
    expect(exportScope(['b', 'a', 'a', 'gone', 'c'], current, { ...EMPTY_FILTERS, search: 'Visible' }, new Map())).toEqual([b, a])
  })

  it('rechecks dependencies and status with current rows, not the previous visible render', () => {
    const prerequisite = task('prerequisite', { status: 'done' })
    const waiting = task('was-waiting', { description: 'Waiting on #prerequisite' })
    const blocked = task('was-ready', { description: 'Waiting on #open-prerequisite' })
    const current = [waiting, blocked, prerequisite, task('open-prerequisite')]
    expect(exportScope([waiting.id, blocked.id], current, { ...EMPTY_FILTERS, availability: ['ready'] }, new Map())).toEqual([waiting])
    expect(exportScope([waiting.id, blocked.id], current, { ...EMPTY_FILTERS, availability: ['waiting'] }, new Map())).toEqual([blocked])
  })

  it('honors the current stuck, status and label filters, even for a formerly visible selection', () => {
    const selected = task('selected', { status: 'in_progress', label_ids: ['bug'] })
    const other = task('other', { status: 'in_review', label_ids: ['bug'] })
    const current = [selected, other]
    const filters = { ...EMPTY_FILTERS, availability: ['stuck'] as const, statuses: ['in_progress'] as const, labelIds: ['bug'] }
    expect(exportScope([selected.id, other.id], current, { ...filters, availability: [...filters.availability], statuses: [...filters.statuses] }, new Map([[other.id, 8]]))).toEqual([])
    expect(exportScope([selected.id, other.id], current, { ...filters, availability: [...filters.availability], statuses: [...filters.statuses] }, new Map([[selected.id, 8], [other.id, 8]]))).toEqual([selected])
  })
})
