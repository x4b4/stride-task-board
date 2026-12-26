import { describe, expect, it } from 'vitest'
import { personDayPatch } from '../src/lib/peopleWeek'
import { UNASSIGNED, type Task } from '../src/lib/types'

const task = { id: 't', due_date: '2026-06-09', assignee_ids: ['ava', 'leo'] } as unknown as Task
const undated = { ...task, due_date: null }

describe('dragging a task to a person\u2019s day', () => {
  it('changes only what differs', () => {
    expect(personDayPatch(task, 'ava', { person: 'ava', due: '2026-06-09' })).toBeNull()
    expect(personDayPatch(task, 'ava', { person: 'ava', due: '2026-06-10' })).toEqual({ due_date: '2026-06-10' })
    expect(personDayPatch(task, 'ava', { person: 'mia', due: '2026-06-09' })).toEqual({ assignee_ids: ['mia', 'leo'] })
    expect(personDayPatch(task, 'leo', { person: 'mia', due: '2026-06-11' })).toEqual({ assignee_ids: ['ava', 'mia'], due_date: '2026-06-11' })
    expect(personDayPatch(task, 'ava', { person: UNASSIGNED, due: '2026-06-09' })).toEqual({ assignee_ids: [] })
  })
  it('gives an undated task a day without dropping anyone who has it', () => {
    expect(personDayPatch(undated, undefined, { person: 'leo', due: '2026-06-09' })).toEqual({ due_date: '2026-06-09' })
    expect(personDayPatch({ ...undated, assignee_ids: [] }, undefined, { person: 'mia', due: '2026-06-09' })).toEqual({ assignee_ids: ['mia'], due_date: '2026-06-09' })
    expect(personDayPatch({ ...undated, assignee_ids: ['ava'] }, undefined, { person: 'mia', due: '2026-06-09' })).toEqual({ assignee_ids: ['mia'], due_date: '2026-06-09' })
  })
})
