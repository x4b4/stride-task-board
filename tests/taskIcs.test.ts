import { describe, expect, it } from 'vitest'
import { tasksIcs } from '../src/lib/taskIcs'
import type { Task } from '../src/lib/types'

const task: Task = {
  id: 'a1', user_id: 'private-id', title: 'Book venue', description: null, status: 'todo', priority: 'high',
  due_date: '2027-01-01', position: 0, created_at: '', updated_at: '', assignee_ids: [], label_ids: [], comment_count: 0,
}
const now = new Date('2026-12-23T10:20:30.456Z')
const unfold = (ics: string) => ics.replaceAll('\r\n ', '')

describe('calendar file', () => {
  it('makes an all-day event for each unfinished task with a due date', () => {
    const ics = tasksIcs([task, { ...task, id: 'a2', status: 'done' }, { ...task, id: 'a3', due_date: null }], undefined, now)
    expect(ics).toBe([
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Stride//Tasks//EN',
      'BEGIN:VEVENT', 'UID:a1@stride', 'DTSTAMP:20261223T102030Z', 'DTSTART;VALUE=DATE:20270101', 'SUMMARY:Book venue', 'TRANSP:TRANSPARENT', 'END:VEVENT',
      'END:VCALENDAR', '',
    ].join('\r\n'))
  })
  it('keeps text from adding its own lines', () => {
    const ics = tasksIcs([{ ...task, title: 'A, b; c\\d', description: 'One\r\nEND:VEVENT\nTwo\rThree' }], undefined, now)
    expect(ics).toContain('SUMMARY:A\\, b\\; c\\\\d\r\n')
    expect(ics).toContain('DESCRIPTION:One\\nEND:VEVENT\\nTwo\\nThree\r\n')
  })
  it('names the tasks it waits on instead of their ids', () => {
    const other = { ...task, id: '0b6f1c1e-8f0b-4c53-9a53-0d7a7c1f2a11', title: 'Set a budget' }
    const ics = tasksIcs([{ ...task, description: `Waiting on #${other.id}` }, other], undefined, now)
    expect(ics).toContain('DESCRIPTION:Waiting on Set a budget')
    expect(ics).not.toContain(`#${other.id}`)
  })
  it('counts existing prerequisites outside exported events even when a matching task is undated or completed', () => {
    const visible = { ...task, id: 'visible-event', title: 'Visible, budget; review' }
    const hidden = { ...task, id: 'private-event', title: 'Confidential dependency' }
    const undated = { ...task, id: 'private-undated', title: 'Undated private task', due_date: null }
    const done = { ...task, id: 'private-done', title: 'Finished private task', status: 'done' as const }
    const selected = { ...task, description: 'Notes\n- [ ] Step\nWaiting on #visible-event, #private-event, #private-undated\nWaiting on #private-event, #private-done, #deleted' }
    const ics = unfold(tasksIcs([selected, visible, undated, done], [selected, visible, hidden, undated, done], now))
    expect(ics).toContain('DESCRIPTION:Notes\\n- [ ] Step\\nWaiting on Visible\\, budget\\; review\\; 3 tasks outside export')
    expect(ics).not.toMatch(/Confidential dependency|Undated private task|Finished private task|private-event|private-undated|private-done|#visible-event|#deleted/)
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2)
  })
  it('folds long lines at 75 bytes without splitting a character', () => {
    const title = 'Café 🎉 日本語 '.repeat(20)
    const ics = tasksIcs([{ ...task, title }], undefined, now)
    for (const line of ics.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75)
    expect(unfold(ics)).toContain(`SUMMARY:${title}\r\n`)
    expect(ics).not.toContain('\uFFFD')
  })
})
