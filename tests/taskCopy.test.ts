import { expect, it } from 'vitest'
import { copyTask } from '../src/lib/taskCopy'
import type { Task } from '../src/lib/types'

const original: Task = {
  id: 'old', user_id: 'user', title: 'Prepare release', status: 'done',
  description: 'Notes\n* [X] First\n- [ ] Second\n\nRepeats every week',
  priority: 'high', due_date: '2026-12-01', position: 1,
  created_at: 'yesterday', updated_at: 'today',
  assignee_ids: ['person'], label_ids: ['label'], comment_count: 3,
}

it('copies useful fields while keeping history and old progress on the original', () => {
  const copy = copyTask(original)
  expect(copy).toEqual({
    title: 'Prepare release (copy)', status: 'todo',
    description: 'Notes\n* [ ] First\n- [ ] Second',
    priority: 'high', due_date: null, assignee_ids: ['person'], label_ids: ['label'],
  })
  expect(copy.assignee_ids).not.toBe(original.assignee_ids)
  expect(copy.label_ids).not.toBe(original.label_ids)
  expect(original.description).toContain('[X]')
  expect(original.status).toBe('done')
})

it('keeps the copy suffix and valid text within title limits', () => {
  expect(copyTask({ ...original, title: 'a'.repeat(200) }).title).toBe('a'.repeat(193) + ' (copy)')
  expect(copyTask({ ...original, title: 'a'.repeat(192) + '😀' }).title).toBe('a'.repeat(192) + ' (copy)')
})

it('does not expand a full description or mistake ordinary prose for a schedule', () => {
  const description = 'a'.repeat(4980) + '\n- [X] Verify'
  expect(copyTask({ ...original, description }).description).toBe(description.replace('[X]', '[ ]'))
  expect(copyTask({ ...original, description: 'Repeats every blue moon' }).description).toBe('Repeats every blue moon')
  expect(copyTask({ ...original, description: 'Repeats every weekday' }).description).toBeNull()
  expect(copyTask({ ...original, description: null }).description).toBeNull()
})
