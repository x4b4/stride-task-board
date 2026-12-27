import { describe, expect, it } from 'vitest'
import { listedTasks } from '../src/lib/taskList'
import { parseTaskTable } from '../src/lib/taskTable'
import { tasksCsv } from '../src/lib/taskCsv'
import type { Task } from '../src/lib/types'

const named = (id: string, name: string) => ({ id, name, color: '#000000', created_at: '' })
const labels = [named('bug', 'Bug'), named('ux', 'User research')]
const members = [named('ava', 'Ava Chen'), named('leo', 'Leo Park')]
const read = (text: string, locale = 'en-US') => parseTaskTable(text, { labels, members, locale })
const made = (text: string, locale?: string) => listedTasks(read(text, locale)!.tasks, 'todo', [])

describe('reading a spreadsheet of tasks', () => {
  it.each(['Buy milk, eggs and bread\nCall Sam', 'Task, notes and a pen\nCall Sam', 'Title,Status', 'One\nTwo', '', 'Name, email\nSam, s@example.com', ',', ';', '\t,\n,', '"",""\n,'])('leaves an ordinary list alone: %j', (text) => {
    expect(read(text)).toBeNull()
  })
  it('reads pasted cells into every field', () => {
    expect(made('Task\tStatus\tPriority\tDue\tOwner\tTags\tNotes\nFix login\tDoing\tUrgent\t12/25/2026\tava\tbug; user research\tSee log\nPlan\t\tMedium\t\t\t\t')).toMatchObject([
      { title: 'Fix login', status: 'in_progress', priority: 'high', due_date: '2026-12-25', assignee_ids: ['ava'], label_ids: ['bug', 'ux'], description: 'See log' },
      { title: 'Plan', status: 'todo', priority: 'normal', due_date: null, description: null },
    ])
  })
  it('reads quoted commas, quotes and new lines, and keeps each row whole for a retry', () => {
    const table = read('\uFEFFTitle,Description\r\n"Ship, ""v2""","One\r\nTwo"\r\n,no title\r\nNext,\r\n')!
    expect(table.tasks.map((t) => [t.title, t.notes])).toEqual([['Ship, "v2"', 'One\nTwo'], ['Next', '']])
    const again = read([table.header, table.tasks[0].source].join('\n'))!
    expect(again.tasks).toEqual([table.tasks[0]])
  })
  it('brings back Stride’s own export', () => {
    const task: Task = {
      id: 'a', user_id: 'u', title: '=Sum of parts', description: 'Notes\n\n- [x] One\n- [ ] Two\n\nRepeats every week', status: 'in_review', priority: 'low',
      due_date: '2027-01-02', position: 1, created_at: '', updated_at: '', assignee_ids: ['ava', 'leo'], label_ids: ['ux'], comment_count: 2,
    }
    const { title, description, status, priority, due_date, assignee_ids, label_ids } = task
    expect(made(tasksCsv([task], members, labels))).toEqual([{ title, description, status, priority, due_date, assignee_ids, label_ids, position: expect.any(Number) }])
  })
  it('works out which number is the day', () => {
    const due = (dates: string[], locale?: string) => made(['Title;Due', ...dates.map((d) => `x;${d}`)].join('\n'), locale).map((t) => t.due_date)
    expect(due(['3/4/2026'], 'en-US')).toEqual(['2026-03-04'])
    expect(due(['3/4/2026'], 'en-GB')).toEqual(['2026-04-03'])
    expect(due(['3/4/2026', '25/4/26'], 'en-US')).toEqual(['2026-04-03', '2026-04-25'])
    expect(due(['3.4.2026', '4.25.2026'], 'en-GB')).toEqual(['2026-03-04', '2026-04-25'])
    expect(due(['2026-12-25T10:00:00Z', 'Dec 5, 2026', '5 December 2026', 'December 5th, 2026'])).toEqual(['2026-12-25', '2026-12-05', '2026-12-05', '2026-12-05'])
  })
  it('reads unambiguous dates row by row and flags only genuinely ambiguous mixed dates', () => {
    const csv = 'Title;Due\nUS;12/31/2027\nOther;25/04/2027\nAmbiguous;03/04/2027\nSame;5/5/2027\nISO;2027-08-09T10:00:00Z\nLeap;29/02/2028\nInvalid;31/99/2027'
    for (const locale of ['en-US', 'en-GB']) {
      const table = read(csv, locale)!
      expect(table.dateOrder).toBe('mixed')
      expect(table.ambiguousDates).toBe(1)
      expect(table.leftOut).toEqual(['03/04/2027', '31/99/2027'])
      expect(listedTasks(table.tasks, 'todo', []).map(t => t.due_date)).toEqual(['2027-12-31', '2027-04-25', null, '2027-05-05', '2027-08-09', '2028-02-29', null])
    }
  })
  it('does not let invalid or untitled rows decide the date order', () => {
    const csv = 'Title;Due\nA;3/4/2027\nImpossible;31/02/2027\n;25/04/2027'
    expect(made(csv, 'en-US').map(t => t.due_date)).toEqual(['2027-03-04', null])
    expect(made(csv, 'en-GB').map(t => t.due_date)).toEqual(['2027-04-03', null])
  })
  it('keeps an inferred or mixed date order when only failed rows are retried', () => {
    for (const [dateRows, expected] of [
      ['Day;25/04/2027', '2027-04-03'],
      ['US;12/31/2027\nDay;25/04/2027', null],
    ] as const) {
      const original = read(`Title;Due\n${dateRows}\nAmbiguous;03/04/2027`, 'en-US')!
      const retry = parseTaskTable([original.header, original.tasks.at(-1)!.source].join('\n'), { labels, members, locale: 'en-US', retryDateOrder: original.dateOrder })!
      expect(listedTasks(retry.tasks, 'todo', [])[0].due_date).toBe(expected)
      expect(retry.ambiguousDates).toBe(expected === null ? 1 : 0)
    }
  })
  it('validates years without silently turning year zero or early years into the 1900s', () => {
    expect(made('Title;Due\nA;0000-01-01\nB;0099-01-01').map(t => t.due_date)).toEqual([null, '0099-01-01'])
  })
  it('says what it left out instead of guessing', () => {
    const table = read('Title,Status,Assignee,Labels,Due\nA,Icebox,Sam,"Bug,Sales",someday\nB,Done,Sam,,2/30/2026')!
    expect(table.leftOut).toEqual(['someday', 'Sales', 'Sam', 'Icebox', '2/30/2026'])
    expect(listedTasks(table.tasks, 'in_review', []).map((t) => [t.status, t.label_ids])).toEqual([['in_review', ['bug']], ['done', []]])
  })
  it('keeps the whole of a long title', () => {
    const long = `${'word '.repeat(60)}end`
    const [task] = made(`Title,Notes\n${long},Extra`)
    expect(task.title.length).toBeLessThanOrEqual(200)
    expect(task.description).toBe(`${long}\n\nExtra`)
  })
})

describe('names a board doesn’t have', () => {
  it('offers each once, unless it’s too long or already there twice', () => {
    const people = [named('s1', 'Sam'), named('s2', 'sam')]
    const table = parseTaskTable(`Title,Owner,Labels\nA,"Sam, Jo Reed","Sales, ${'x'.repeat(31)}"\nB,jo reed,sales`, { labels, members: people })!
    expect(table.missing).toEqual({ labels: ['Sales'], people: ['Jo Reed'] })
  })
})

describe('names with punctuation', () => {
  it('round trips the exact people and labels without guessing or splitting existing matches', () => {
    const people = [named('p1', 'Smith, Jane'), named('p2', 'Smith'), named('p3', 'Jane'), named('p4', 'Say "hi"')]
    const tags = [named('t1', 'Sales; EU'), named('t2', 'QA | R&D'), named('t3', 'Sales'), named('t4', 'EU')]
    const task: Task = {
      id: 'a', user_id: 'u', title: 'Exact names', description: null, status: 'todo', priority: 'normal',
      due_date: null, position: 0, created_at: '', updated_at: '', assignee_ids: ['p1', 'p4'], label_ids: ['t1', 't2'], comment_count: 0,
    }
    const csv = tasksCsv([task], people, tags)
    const same = parseTaskTable(csv, { members: people, labels: tags })!
    expect(same.leftOut).toEqual([])
    expect(listedTasks(same.tasks, 'todo', [])[0]).toMatchObject({ assignee_ids: ['p1', 'p4'], label_ids: ['t1', 't2'] })
    const empty = parseTaskTable(csv, { members: [], labels: [] })!
    expect(empty.missing).toEqual({ people: ['Smith, Jane', 'Say "hi"'], labels: ['Sales; EU', 'QA | R&D'] })
    const similar = parseTaskTable(csv, {
      members: [named('also', 'Smith, Janet')],
      labels: [named('also', 'Sales; Europe'), named('also2', 'QA|R&D')],
    })!
    expect(similar.missing).toEqual(empty.missing)
    expect(listedTasks(similar.tasks, 'todo', [])[0]).toMatchObject({ assignee_ids: [], label_ids: [] })
  })
})
