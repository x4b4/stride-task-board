import { describe, expect, it } from 'vitest'
import { parseQuickAdd, quickAddFields } from '../src/lib/quickAdd'
import { listedTasks, parseTaskList } from '../src/lib/taskList'

const named = (id: string, name: string) => ({ id, name, color: '#000000', created_at: '' })
const members = [
  named('j', 'Smith, Jane'), named('short', 'Smith'), named('other', 'Smith, Janet'),
  named('quote', 'Jane "JJ" Smith'), named('backslash', 'A\\B'), named('ava', 'Ava Chen'),
]
const labels = [named('qa', 'QA; Review'), named('similar', 'QA; Reviewer'), named('bug', 'Bug'), named('research', 'User research')]
const now = new Date(2027, 0, 1, 12)
const read = (text: string, keep: string[] = []) => parseQuickAdd(text, { members, labels, keep, now })

describe('quoted quick add names', () => {
  it('sets exact full names alongside existing date, priority and estimate shorthand', () => {
    const raw = 'Send update @"Smith, Jane" #"QA; Review" !high ~45m tomorrow'
    const result = read(raw)
    expect(result.title).toBe('Send update')
    expect(result.matches).toContainEqual({ raw: '@"Smith, Jane"', kind: 'member', member: members[0] })
    expect(result.matches).toContainEqual({ raw: '#"QA; Review"', kind: 'label', label: labels[0] })
    expect(quickAddFields(result.matches)).toMatchObject({ assignee_ids: ['j'], label_ids: ['qa'], due_date: '2027-01-02', priority: 'high' })
  })

  it('accepts iPhone smart quotes and quoted names with escaped literal quotes or backslashes', () => {
    expect(quickAddFields(read('Call @“Smith, Jane” #“QA; Review”').matches)).toMatchObject({ assignee_ids: ['j'], label_ids: ['qa'] })
    for (const raw of ['@"Jane ""JJ"" Smith"', String.raw`@"Jane \"JJ\" Smith"`]) {
      expect(quickAddFields(read('Call ' + raw).matches).assignee_ids).toEqual(['quote'])
    }
    expect(quickAddFields(read(String.raw`Call @"A\\B"`).matches).assignee_ids).toEqual(['backslash'])
  })

  it('keeps unknown, ambiguous or incomplete quoted names and their internal tokens literal', () => {
    for (const text of [
      'Call @"Smith, Jan"', 'Call #"QA; Rev"', 'Call @"unknown #bug !high tomorrow"',
      'Call @"unknown #bug !high tomorrow', 'Call @“unknown #bug friday',
      'Call @"Ava Chen"suffix', 'Call @""', 'Call "Ava Chen"'
    ]) expect(read(text)).toEqual({ title: text, matches: [] })
    expect(read('Report #"Unknown @ava" tomorrow')).toMatchObject({ title: 'Report #"Unknown @ava"', matches: [{ kind: 'due', date: '2027-01-02' }] })
    expect(parseQuickAdd('Call @"Sam Reed"', { members: [named('s1', 'Sam Reed'), named('s2', 'sam reed')], labels, now })).toEqual({ title: 'Call @"Sam Reed"', matches: [] })
  })

  it('retains original quoted text when kept, preserves ordinary shorthand, and deduplicates matches', () => {
    const text = 'Send @"Smith, Jane" #"QA; Review" @ava #bug'
    const result = read(text, ['@"Smith, Jane"'])
    expect(result.title).toBe('Send @"Smith, Jane"')
    expect(quickAddFields(result.matches)).toMatchObject({ assignee_ids: ['ava'], label_ids: ['qa', 'bug'] })
    expect(read('Send @ava @"Ava Chen" #bug #"Bug"').matches).toHaveLength(2)
    expect(read('@"Smith, Jane"')).toEqual({ title: '@"Smith, Jane"', matches: [] })
    expect(read('Fix @"Smith, Jane" !high tomorrow', ['@"Smith, Jane"']).title).toBe('Fix @"Smith, Jane"')
  })

  it('uses the same rules for pasted lists and respects keeping a row’s quoted word', () => {
    const text = '- Send @"Smith, Jane" #"QA; Review"\n- Call @“Ava Chen” #bug\n- Keep @"unknown tomorrow'
    const parsed = parseTaskList(text, { labels, members, now, keep: { 'Send @"Smith, Jane" #"QA; Review"': ['#"QA; Review"'] } })
    const tasks = listedTasks(parsed.tasks, 'todo', [])
    expect(tasks).toMatchObject([
      { title: 'Send #"QA; Review"', assignee_ids: ['j'], label_ids: [] },
      { title: 'Call', assignee_ids: ['ava'], label_ids: ['bug'] },
      { title: 'Keep @"unknown tomorrow', assignee_ids: [], due_date: null },
    ])
  })
})
