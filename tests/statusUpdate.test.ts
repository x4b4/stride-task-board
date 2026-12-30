import { describe, expect, it } from 'vitest'
import { finishedAt, maybeFinished, periodStart, reportStart, statusUpdate } from '../src/lib/statusUpdate'
import type { Activity, Status, Task, TeamMember } from '../src/lib/types'
import { waitingTasks } from '../src/lib/waiting'

const now = new Date(2026, 11, 23, 10) // a Wednesday
const task = (id: string, status: Status, more: Partial<Task> = {}): Task => ({
  id, user_id: 'u', title: `Task ${id}`, description: null, status, priority: 'normal', due_date: null, position: 1,
  created_at: '2026-12-01T09:00:00.000Z', updated_at: '2026-12-01T09:00:00.000Z', assignee_ids: [], label_ids: [], comment_count: 0, ...more,
})
const moved = (from: string, to: string, created_at: string): Activity => ({ id: created_at, task_id: 'a', kind: 'status_changed', meta: { from, to }, created_at })
const members = new Map(['Ava', 'Leo'].map((name) => [name, { id: name, name, color: '', created_at: '' } as TeamMember]))
const write = (tasks: Task[], finished: Task[] = []) => statusUpdate(tasks, finished, { members, waiting: waitingTasks(tasks) }, now)

describe('period', () => {
  it('goes back to the last working day', () => {
    const start = (day: number) => periodStart('day', new Date(2026, 11, day, 10)).getDate()
    expect([21, 22, 25, 26, 27].map(start)).toEqual([18, 21, 24, 25, 25])
  })
  it('accepts exact local calendar dates through today, including leap day', () => {
    expect(reportStart('2026-12-23', now)).toEqual(new Date(2026, 11, 23))
    expect(reportStart('2026-12-01', now)).toEqual(new Date(2026, 11, 1))
    expect(reportStart('2024-02-29', now)).toEqual(new Date(2024, 1, 29))
    for (const invalid of ['', '2026-12-24', '2026-02-29', '2026-13-01', '0000-01-01', '2026-12-1', '2026-12-23T00:00:00Z']) {
      expect(reportStart(invalid, now)).toBeNull()
    }
  })
  it('starts at midnight a week ago', () => expect(periodStart('week', now)).toEqual(new Date(2026, 11, 16)))
})

describe('finished tasks', () => {
  it('uses the last move to Done, or when it was added as done', () => {
    const t = task('a', 'done')
    expect(finishedAt(t, [moved('todo', 'done', '2026-12-10'), moved('done', 'todo', '2026-12-11'), moved('todo', 'done', '2026-12-12')])).toEqual({ at: '2026-12-12', recorded: true })
    const created: Activity = { id: 'created', task_id: t.id, kind: 'created', meta: { status: 'done' }, created_at: t.created_at }
    expect(finishedAt(t, [created])).toEqual({ at: t.created_at, recorded: true })
    expect(finishedAt(t, [])).toEqual({ at: t.created_at, recorded: false })
    expect(finishedAt(t, [{ ...created, meta: { status: 'todo' } }])).toEqual({ at: t.created_at, recorded: false })
    // Preserve the chart's historical ordering for both common timestamp spellings.
    const timestamps = ['2026-12-12T10:00:00Z', '2026-12-12T10:00:00+00:00', '2026-12-12T10:00:00.001Z']
    expect(finishedAt(t, timestamps.map((at) => moved('todo', 'done', at))).at).toBe([...timestamps].sort().at(-1))
    // A last known reopening does not confirm a later move to Done.
    expect(finishedAt(t, [moved('todo', 'done', '2026-12-10'), moved('done', 'todo', '2026-12-11')])).toEqual({ at: '2026-12-10', recorded: false })
  })
  it('only looks at done tasks that changed since', () => {
    const recent = '2026-12-22T12:00:00.000Z'
    const all = [task('a', 'done'), task('b', 'done', { updated_at: recent }), task('c', 'todo', { updated_at: recent })]
    expect(maybeFinished(all, periodStart('day', now)).map((t) => t.id)).toEqual(['b'])
  })
})

describe('text', () => {
  it('groups tasks, with people, dates and what they wait on', () => {
    const done = task('done', 'done', { assignee_ids: ['Ava', 'Leo', 'gone'] })
    const tasks = [
      done,
      task('late', 'in_progress', { due_date: '2026-12-22', assignee_ids: ['Leo'], position: 2 }),
      task('first', 'in_progress', { title: 'Two\n lines ', due_date: '2026-12-24' }),
      task('review', 'in_review', { due_date: '2026-12-30' }),
      task('held', 'todo', { description: 'Waiting on #late' }),
      task('missed', 'todo', { due_date: '2026-12-01' }),
      task('later', 'todo', { due_date: '2026-12-29' }),
    ]
    expect(write(tasks, [done])).toBe(
      `Done
- Task done (Ava and Leo)

In progress
- Two lines (due tomorrow)
- Task late (Leo, due yesterday, overdue)

In review
- Task review (due Dec 30)

Waiting
- Task held (on “Task late”)

Overdue, not started
- Task missed (due Dec 1, overdue)`,
    )
  })
  it('counts blockers outside the selected tasks without naming them', () => {
    const held = task('held', 'todo', { description: 'Waiting on #inside, #outside, #other' })
    const inside = task('inside', 'in_progress', { title: 'Selected blocker' })
    const outside = task('outside', 'todo', { title: 'Outside title' })
    const other = task('other', 'todo', { title: 'Another outside title' })
    const lookups = { members, waiting: waitingTasks([held, inside, outside, other]) }
    expect(statusUpdate([held], [], lookups, now)).toBe('Waiting\n- Task held (on 3 tasks outside selection)')
    expect(statusUpdate([held, inside], [], lookups, now)).toBe('In progress\n- Selected blocker\n\nWaiting\n- Task held (on “Selected blocker” and 2 tasks outside selection)')
    expect(statusUpdate([held, inside, outside, other], [], lookups, now)).toContain('on “Selected blocker” and “Outside title” and “Another outside title”')
  })
  it('does not include finished history outside the current selection', () => {
    const done = task('done', 'done')
    const hidden = task('hidden', 'done', { title: 'Outside completion' })
    expect(statusUpdate([done], [done, hidden], { members, waiting: new Map() }, now)).toBe('Done\n- Task done')
  })
  it('is empty when nothing was finished or started', () => expect(write([task('a', 'todo'), task('b', 'done')])).toBe(''))
})
