import { describe, expect, it } from 'vitest'
import { tasksCsv } from '../src/lib/taskCsv'
import type { Task } from '../src/lib/types'

const task: Task = {
  id: 'task-id', user_id: 'private-id', title: 'Plan "résumé", review', description: 'One\n- [ ] Two',
  status: 'in_progress', priority: 'high', due_date: '2027-01-01', position: 0,
  created_at: '', updated_at: '', assignee_ids: ['m1', 'm2'], label_ids: ['l1'], comment_count: 2,
}
const person = (id: string, name: string) => ({ id, name, color: '', created_at: '' })
const header = '\uFEFF"Title","Status","Priority","Due date","Assignees","Labels","Description","Comment count"\r\n'

describe('task CSV', () => {
  it('quotes text, keeps line breaks and names, and exports a task only once', () => {
    const csv = tasksCsv([task, task], [person('m1', 'Mia'), person('m2', 'Ava')], [person('l1', 'Bug')])
    expect(csv).toBe(header + '"Plan ""résumé"", review","In Progress","High","2027-01-01","Mia; Ava","Bug","One\n- [ ] Two","2"\r\n')
    expect(csv).not.toContain('private-id')
  })
  it('neutralizes spreadsheet formulas in all text fields', () => {
    const csv = tasksCsv([{ ...task, title: '  =1+1', description: '\t@SUM(1)', due_date: null }],
      [person('m1', '+Mia')], [person('l1', '－Label')])
    expect(csv).toBe(header + '"\'  =1+1","In Progress","High","","\'+Mia","\'－Label","\'\t@SUM(1)","2"\r\n')
  })
  it('handles empty results and optional fields', () => {
    expect(tasksCsv([], [], [])).toBe(header)
    expect(tasksCsv([{ ...task, title: 'Blank', due_date: null, description: null }], [], []))
      .toBe(header + '"Blank","In Progress","High","","","","","2"\r\n')
  })
})
