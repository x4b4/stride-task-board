import { describe, expect, it } from 'vitest'
import { boxPatch } from '../src/lib/boardRows'
import { GAP } from '../src/lib/position'
import type { Task } from '../src/lib/types'

const task = { id: 't', status: 'todo', priority: 'normal', assignee_ids: ['ava', 'leo'], label_ids: ['bug'], position: 5 } as unknown as Task
const all = [task, { ...task, id: 'u', status: 'in_review', position: 40 }]
const move = (row: string, status: Task['status']) => boxPatch(task, 'person', 'ava', { row, status }, all)

describe('moving a task to another box of the board', () => {
  it('changes only what differs', () => {
    expect(move('ava', 'todo')).toBeNull()
    expect(move('ava', 'in_review')).toEqual({ status: 'in_review' })
    expect(move('mia', 'todo')).toEqual({ assignee_ids: ['mia', 'leo'] })
  })
  it('changes both at once, and puts it on top of the column', () => {
    expect(move('mia', 'in_review')).toEqual({ assignee_ids: ['mia', 'leo'], status: 'in_review', position: 40 - GAP })
  })
})
