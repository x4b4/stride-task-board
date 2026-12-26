import { describe, expect, it } from 'vitest'
import { groupPatch } from '../src/lib/listDrop'
import { UNASSIGNED, type Task } from '../src/lib/types'

const now = new Date(2026, 11, 28)
const task = { id: 't', status: 'todo', priority: 'normal', due_date: '2026-12-20', assignee_ids: ['ava', 'leo'], label_ids: ['bug'] } as unknown as Task

describe('dragging a task to another list group', () => {
  it('sets the status or priority', () => {
    expect(groupPatch(task, 'status', 'todo', 'in_review')).toEqual({ status: 'in_review' })
    expect(groupPatch(task, 'priority', 'normal', 'high')).toEqual({ priority: 'high' })
  })
  it('hands it over from the person it was dragged from, and keeps the others', () => {
    expect(groupPatch(task, 'person', 'ava', 'mia')).toEqual({ assignee_ids: ['mia', 'leo'] })
    expect(groupPatch(task, 'person', 'ava', 'leo')).toEqual({ assignee_ids: ['leo'] })
    expect(groupPatch(task, 'person', 'ava', UNASSIGNED)).toEqual({ assignee_ids: [] })
    expect(groupPatch({ ...task, assignee_ids: [] }, 'person', UNASSIGNED, 'mia')).toEqual({ assignee_ids: ['mia'] })
  })
  it('swaps the label', () => {
    expect(groupPatch(task, 'label', 'bug', 'design')).toEqual({ label_ids: ['design'] })
    expect(groupPatch(task, 'label', 'bug', 'none')).toEqual({ label_ids: [] })
  })
  it('picks a day only where the group names one', () => {
    const to = (group: string, t = task) => groupPatch(t, 'due', 'overdue', group, now)
    expect(to('today')).toEqual({ due_date: '2026-12-28' })
    expect(to('week')).toEqual({ due_date: '2027-01-04' })
    expect(to('none')).toEqual({ due_date: null })
    expect(to('done')).toEqual({ status: 'done' })
    expect(to('later')).toBeNull()
    expect(groupPatch(task, 'due', 'today', 'overdue', now)).toBeNull()
    expect(to('today', { ...task, status: 'done' })).toBeNull()
  })
  it('does nothing in its own group or an ungrouped list', () => {
    expect(groupPatch(task, 'status', 'todo', 'todo')).toBeNull()
    expect(groupPatch(task, 'none', 'all', 'other')).toBeNull()
  })
})
