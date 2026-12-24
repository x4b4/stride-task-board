import { expect, it } from 'vitest'
import { taskSummary } from '../src/lib/taskSummary'
import type { Task } from '../src/lib/types'

const task: Task = {
  id: 'private-id', user_id: 'private-user', title: 'Fix login', description: null, status: 'todo',
  priority: 'normal', due_date: null, position: 1, created_at: '', updated_at: '', assignee_ids: [],
  label_ids: [], comment_count: 3,
}
const named = (id: string, name: string) => ({ id, name, color: '', created_at: '' })

it('copies only known visible fields for a simple task', () => {
  expect(taskSummary(task, [], [])).toBe('Fix login\nTo Do\nNormal priority')
})

it('includes exact due date, known names, notes and checked items without internal ids', () => {
  expect(taskSummary({
    ...task, status: 'in_progress', priority: 'high', due_date: '2027-01-03',
    description: 'Check the logs.\n\n- [x] Reproduce\n- [ ] Test fix\n\nRepeats every week\nWaiting on #private-wait',
    assignee_ids: ['a', 'unknown-person'], label_ids: ['b', 'unknown-label'],
  }, [named('a', 'Mia')], [named('b', 'Bug')])).toBe(
    'Fix login\nIn Progress\nHigh priority\nDue 2027-01-03\nRepeats every week\nAssigned: Mia\nLabels: Bug\n\nCheck the logs.\n\n- [x] Reproduce\n- [ ] Test fix',
  )
})
