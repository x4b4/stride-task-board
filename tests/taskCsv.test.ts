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
  it('counts dependencies outside the exported rows without exposing their titles or ids', () => {
    const visible = { ...task, id: 'visible-id', title: 'Visible, “budget”' }
    const hidden = { ...task, id: 'hidden-id', title: 'Confidential dependency' }
    const second = { ...task, id: 'second-hidden-id', title: 'Another private task' }
    const selected = { ...task, description: 'Notes\n- [ ] Step\nWaiting on #visible-id, #hidden-id, #missing-id\nWaiting on #hidden-id, #second-hidden-id' }
    const csv = tasksCsv([selected, visible], [], [], [selected, visible, hidden, second])
    expect(csv).toContain('Notes\n- [ ] Step\nWaiting on Visible, “budget”; 2 tasks outside export')
    expect(csv).not.toMatch(/Confidential dependency|Another private task|hidden-id|visible-id|missing-id/)
    const full = tasksCsv([selected, visible, hidden, second], [], [])
    expect(full).toContain('Waiting on Visible, “budget”; Confidential dependency; Another private task')
    expect(full).not.toContain('outside export')
    expect(full).not.toContain('hidden-id')
  })
  it('keeps literal code and notes, but omits deleted metadata references', () => {
    const hidden = { ...task, id: 'hidden-id', title: 'Private dependency' }
    const description = 'Example:\n```text\nWaiting on #sample-id\n```\n- [x] Keep this\nWaiting on #hidden-id, #deleted-id'
    const csv = tasksCsv([{ ...task, description }], [], [], [task, hidden])
    expect(csv).toContain('Example:\n```text\nWaiting on #sample-id\n```\n- [x] Keep this\nWaiting on 1 task outside export')
    expect(csv).not.toMatch(/Private dependency|hidden-id|deleted-id/)
  })
  it('exports numeric reported time separately without changing the share-link layout', () => {
    const both = { ...task, description: 'Notes\nTakes 1h 30m\nSpent 45m' }
    const estimate = { ...task, id: 'estimate-only', description: 'Takes 2h' }
    const spent = { ...task, id: 'spent-only', status: 'done' as const, description: 'Spent 1h 15m' }
    const literal = { ...task, id: 'literal', description: 'Example:\n```text\nTakes 5h\nSpent 3h\n```' }
    const rows = tasksCsv([both, both, estimate, spent, literal], [], [], [both, estimate, spent, literal], { includeTime: true })
    expect(rows).toContain('"Comment count","Estimated minutes","Logged minutes"\r\n')
    expect(rows).toContain('Notes\nTakes 1h 30m\nSpent 45m","2","90","45"\r\n')
    expect(rows).toContain('"Takes 2h","2","120",""\r\n')
    expect(rows).toContain('"Spent 1h 15m","2","","75"\r\n')
    expect(rows).toContain('Spent 3h\n```","2","",""\r\n')
    expect(rows.match(/"90","45"/g)).toHaveLength(1)
    // Compact task sharing still uses the original columns and description.
    expect(tasksCsv([both], [], [])).toContain('Spent 45m","2"\r\n')
    expect(tasksCsv([both], [], [])).not.toContain('Estimated minutes')
  })
  it('handles empty results and optional fields', () => {
    expect(tasksCsv([], [], [])).toBe(header)
    expect(tasksCsv([{ ...task, title: 'Blank', due_date: null, description: null }], [], []))
      .toBe(header + '"Blank","In Progress","High","","","","","2"\r\n')
  })
})
