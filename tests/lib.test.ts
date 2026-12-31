import { describe, expect, it } from 'vitest'
import { bulkEdits, rangeBetween, undoOf } from '../src/lib/bulk'
import { localWeekStart, monthWeeks, parseCalendarDate, shiftMonth, tasksByDay, undatedTasks, weekLabel, weekOf, weekWithin } from '../src/lib/calendar'
import { checklistMoveTarget, changeDescription, freshDescription, parseDescription, parsePastedChecklist, putStepBack, serializeDescription, swapChecklistItems, takeStep, toggleChecklistItem } from '../src/lib/checklist'
import { taskFromStep } from '../src/lib/taskCopy'
import { formatDue, getDueState } from '../src/lib/dates'
import { activeFilterCount, isFiltering, matchesDue, matchesFilters as matchesWithWaiting, toggleIn } from '../src/lib/filters'
import { groupTasks, type Grouping } from '../src/lib/group'
import { between, columnEdgePosition, GAP, topOf } from '../src/lib/position'
import { linkify, linksIn } from '../src/lib/linkify'
import { parseQuickAdd, quickAddFields, quickAddRepeat } from '../src/lib/quickAdd'
import { sortTasks } from '../src/lib/sort'
import { EMPTY_FILTERS, UNASSIGNED, UNLABELLED, type Filters, type Task } from '../src/lib/types'

const task = (over: Partial<Task> = {}): Task => ({
  id: 't', user_id: 'u', title: 'Write docs', description: null, status: 'todo', priority: 'normal', due_date: null,
  position: 1024, created_at: '', updated_at: '', assignee_ids: [], label_ids: [], comment_count: 0, ...over,
})


const matchesFilters = (task: Task, filters: Filters) => matchesWithWaiting(task, filters, new Map())

describe('checklist', () => {
  it('takes one step out and puts it back where it was', () => {
    const text = 'Notes.\n\n- [x] First\n- [ ] Second\n- [ ] Third\n\nRepeats every week\n\nWaiting on #a'
    const taken = takeStep(text, 1, 'Second')!
    expect(taken).toEqual({ index: 1, description: text.replace('- [ ] Second\n', '') })
    expect(putStepBack(taken.description, taken.index, { text: 'Second', done: false })).toBe(text)
    expect(takeStep(text, 0, 'Third')?.index).toBe(2) // the list moved on
    expect(takeStep(text, 1, 'Gone')).toBeUndefined()
    expect(takeStep('- [ ] Only', 0, 'Only')?.description).toBeNull()
    expect(putStepBack(null, 4, { text: 'Only', done: false })).toBe('- [ ] Only')
  })
  it('makes a step a task that keeps the people, labels and priority but not the date', () => {
    const made = taskFromStep(task({ title: 'Launch', priority: 'high', due_date: '2026-01-02', assignee_ids: ['m'], label_ids: ['l'], status: 'in_progress' }), 'Write the post')
    expect(made).toEqual({ title: 'Write the post', description: 'Part of “Launch”', status: 'todo', priority: 'high', due_date: null, assignee_ids: ['m'], label_ids: ['l'] })
  })
  it('splits prose from items and puts them back together', () => {
    const text = 'Some context.\n\n- [x] First\n- [ ] Second'
    const parsed = parseDescription(text)
    expect(parsed).toEqual({ prose: 'Some context.', items: [{ text: 'First', done: true }, { text: 'Second', done: false }] })
    expect(serializeDescription(parsed.prose, parsed.items)).toBe(text)
  })
  it('leaves ordinary bullets and links in the prose', () => {
    const text = '- a bullet\n[ ] not an item\n- [link](https://example.com)'
    expect(parseDescription(text)).toEqual({ prose: text, items: [] })
  })
  it('keeps fenced examples separate from real checklist steps and task fields', () => {
    const code = ['```md', '- [x] Example', 'Repeats every week', 'Takes 1h', 'Spent 15m', 'Waiting on #example', '```', 'Other text', '```', '- [ ] More code', '```'].join('\n')
    const text = `${code}\n\n- [x] Real\n\nTakes 30m\n\nSpent 5m\n\nRepeats every month\n\nWaiting on #real`
    expect(parseDescription(text)).toEqual({ prose: code, items: [{ text: 'Real', done: true }], estimate: 30, spent: 5, repeat: 'month', waitsOn: ['real'] })
    expect(changeDescription(text, { estimate: 45 })).toBe(text.replace('Takes 30m', 'Takes 45m'))
    expect(freshDescription(text)).toBe(`${code}\n\n- [ ] Real\n\nTakes 30m\n\n\n\nWaiting on #real`)
  })
  it('does not hide saved task fields after an unfinished code fence', () => {
    expect(parseDescription('```md\nNot finished\n\nTakes 35m\n- [ ] Actual')).toEqual({ prose: '```md\nNot finished', items: [{ text: 'Actual', done: false }], estimate: 35 })
  })

  it('treats an empty description as null', () => {
    expect(parseDescription(null)).toEqual({ prose: '', items: [] })
    expect(serializeDescription('  ', [])).toBeNull()
  })

  it('parses pasted lines, preserving order, duplicate steps and checkmarks', () => {
    expect(parsePastedChecklist('  Plain step  \r\n- [x]   Already done\r\n\r\n2) Plain step\r- [ ] Check this\n• More\n☑ Finished\n☐ Pending\n- [x]')).toEqual([
      { text: 'Plain step', done: false },
      { text: 'Already done', done: true },
      { text: 'Plain step', done: false },
      { text: 'Check this', done: false },
      { text: 'More', done: false },
      { text: 'Finished', done: true },
      { text: 'Pending', done: false },
    ])
  })

  it('does not interpret ordinary punctuation, prose or long lines as metadata or truncate them', () => {
    const long = 'a'.repeat(201)
    expect(parsePastedChecklist('01/12 Report\nRepeats every week\nWaiting on #id\n- [link](https://example.com)\n' + long).map(item => item.text)).toEqual([
      '01/12 Report', 'Repeats every week', 'Waiting on #id', '[link](https://example.com)', long,
    ])
    expect(parsePastedChecklist('\n- [ ]\n•\r\n')).toEqual([])
  })

  it('moves the selected step, including duplicate names, without changing its checkmark', () => {
    const { prose, items, repeat, waitsOn } = parseDescription('Notes\n\n- [x] One\n- [ ] One\n- [ ] Two\n\nRepeats every week\n\nWaiting on #abc')
    const target = checklistMoveTarget(items, 0, 1)
    expect(target).toBe(1)
    expect(serializeDescription(prose, swapChecklistItems(items, 0, target), repeat, waitsOn)).toBe('Notes\n\n- [ ] One\n- [x] One\n- [ ] Two\n\nRepeats every week\n\nWaiting on #abc')
    expect(items[0].done).toBe(true)
    expect(swapChecklistItems(items, 1, 1)).toBe(items)
    expect(swapChecklistItems(items, 1, 9)).toBe(items)
  })

  it('moves only between visible steps when completed ones are hidden', () => {
    const { items } = parseDescription('- [ ] Start\n- [x] Hidden\n- [ ] Finish')
    expect(checklistMoveTarget(items, 2, -1, true)).toBe(0)
    expect(checklistMoveTarget(items, 0, 1, true)).toBe(2)
    expect(checklistMoveTarget(items, 0, -1, true)).toBe(0)
    expect(checklistMoveTarget(items, 1, 1, true)).toBe(1)
    expect(swapChecklistItems(items, 2, 0).map(i => i.text)).toEqual(['Finish', 'Hidden', 'Start'])
    expect(checklistMoveTarget(items, 2, -1, false)).toBe(1)
  })

  it('ticks one item and keeps everything else', () => {
    const text = 'Notes\n\n- [x] One\n- [ ] Two\n\nRepeats every week\n\nWaiting on #abc'
    expect(toggleChecklistItem(text, 1)).toBe(text.replace('[ ] Two', '[x] Two'))
    expect(toggleChecklistItem(text, 0)).toBe(text.replace('[x] One', '[ ] One'))
    expect(toggleChecklistItem(text, 5)).toBe(text)
  })
})

describe('due dates', () => {
  const now = new Date(2026, 5, 15, 23, 30)
  it.each([
    ['2026-06-14', 'overdue'], ['2026-06-15', 'today'], ['2026-06-17', 'soon'], ['2026-06-18', 'later'],
  ])('%s is %s', (due, state) => expect(getDueState(due, 'todo', now)).toBe(state))
  it('is never overdue once done', () => expect(getDueState('2026-06-01', 'done', now)).toBe('done'))
  it('uses words for nearby days', () => {
    expect(formatDue('2026-06-16', now)).toBe('Tomorrow')
    expect(formatDue('2026-06-14', now)).toBe('Yesterday')
  })
  it('names the year only when the date is far off in another one', () => {
    const december = new Date(2026, 11, 30, 23, 30)
    expect(formatDue('2027-01-03', december)).toBe('Jan 3')
    expect(formatDue('2026-12-20', new Date(2027, 0, 4))).toBe('Dec 20')
    expect(formatDue('2026-01-03', december)).toBe('Jan 3')
    expect(formatDue('2027-12-30', december)).toBe('Dec 30, 2027')
    expect(formatDue('2025-12-30', december)).toBe('Dec 30, 2025')
  })
})

describe('filters', () => {
  it('searches titles and descriptions, ignoring case', () => {
    expect(matchesFilters(task(), { ...EMPTY_FILTERS, search: ' DOCS ' })).toBe(true)
    expect(matchesFilters(task({ description: 'About onboarding' }), { ...EMPTY_FILTERS, search: 'onboard' })).toBe(true)
    expect(matchesFilters(task(), { ...EMPTY_FILTERS, search: 'nope' })).toBe(false)
  })
  it('finds search words across title and checklist while respecting the other filters', () => {
    const t = task({ title: 'Release plan', description: 'Write notes\n- [ ] Check invoice', status: 'in_progress' })
    expect(matchesFilters(t, { ...EMPTY_FILTERS, search: 'invoice RELEASE notes' })).toBe(true)
    expect(matchesFilters(t, { ...EMPTY_FILTERS, search: 'invoice release', statuses: ['todo'] })).toBe(false)
    expect(matchesFilters(t, { ...EMPTY_FILTERS, search: 'release absent' })).toBe(false)
  })
  it('matches any value in a group but needs every group', () => {
    const t = task({ priority: 'high', label_ids: ['bug'] })
    expect(matchesFilters(t, { ...EMPTY_FILTERS, priorities: ['high', 'low'], labelIds: ['bug'] })).toBe(true)
    expect(matchesFilters(t, { ...EMPTY_FILTERS, priorities: ['high'], labelIds: ['design'] })).toBe(false)
  })
  it('filters by one or more statuses, together with other filters', () => {
    expect(matchesFilters(task({ status: 'done' }), EMPTY_FILTERS)).toBe(true)
    const f = { ...EMPTY_FILTERS, statuses: ['in_progress', 'in_review'] as Task['status'][] }
    expect(matchesFilters(task({ status: 'in_progress' }), f)).toBe(true)
    expect(matchesFilters(task({ status: 'in_review' }), f)).toBe(true)
    expect(matchesFilters(task({ status: 'done' }), f)).toBe(false)
    expect(matchesFilters(task({ status: 'in_review', priority: 'low' }), { ...f, priorities: ['high'] })).toBe(false)
    expect(activeFilterCount(f)).toBe(2)
    expect(isFiltering(f)).toBe(true)
  })
  it('matches checklist progress independently of task status and intersects other facets', () => {
    const open = task({ id: 'open', description: 'Notes\n- [x] First\n- [ ] Second' })
    const complete = task({ id: 'complete', description: '- [x] First\n- [X] Second', priority: 'high' })
    const none = task({ id: 'none', description: 'Notes\nRepeats every week\nWaiting on #abc' })
    const all = [open, complete, none]
    const ids = (filters: Filters) => all.filter((t) => matchesFilters(t, filters)).map((t) => t.id)
    expect(ids({ ...EMPTY_FILTERS, checklist: ['open'] })).toEqual(['open'])
    expect(ids({ ...EMPTY_FILTERS, checklist: ['complete'] })).toEqual(['complete'])
    expect(ids({ ...EMPTY_FILTERS, checklist: ['none'] })).toEqual(['none'])
    expect(ids({ ...EMPTY_FILTERS, checklist: ['open', 'complete'], priorities: ['high'] })).toEqual(['complete'])
    expect(matchesFilters({ ...open, status: 'done' }, { ...EMPTY_FILTERS, checklist: ['open'] })).toBe(true)
    expect(matchesFilters(task({ description: null }), { ...EMPTY_FILTERS, checklist: ['none'] })).toBe(true)
    expect(matchesFilters(task({ description: '- ordinary bullet' }), { ...EMPTY_FILTERS, checklist: ['none'] })).toBe(true)
    expect(activeFilterCount({ ...EMPTY_FILTERS, checklist: ['open', 'none'] })).toBe(2)
    expect(isFiltering({ ...EMPTY_FILTERS, checklist: ['complete'] })).toBe(true)
  })
  it('matches unlabelled tasks alone or alongside selected labels, intersecting other facets', () => {
    const f = { ...EMPTY_FILTERS, labelIds: [UNLABELLED] }
    expect(matchesFilters(task(), f)).toBe(true)
    expect(matchesFilters(task({ label_ids: ['bug'] }), f)).toBe(false)
    const either = { ...f, labelIds: [UNLABELLED, 'bug'] }
    expect(matchesFilters(task(), either)).toBe(true)
    expect(matchesFilters(task({ label_ids: ['bug'] }), either)).toBe(true)
    expect(matchesFilters(task({ label_ids: ['feature'] }), either)).toBe(false)
    expect(matchesFilters(task({ assignee_ids: ['ava'] }), { ...either, memberIds: [UNASSIGNED] })).toBe(false)
    expect(activeFilterCount(f)).toBe(1)
  })
  it('finds tasks nobody is assigned to', () => {
    const f = { ...EMPTY_FILTERS, memberIds: [UNASSIGNED] }
    expect(matchesFilters(task(), f)).toBe(true)
    expect(matchesFilters(task({ assignee_ids: ['ava'] }), f)).toBe(false)
  })
  it('ignores finished tasks when looking for overdue ones', () => {
    expect(matchesDue({ due_date: '2020-01-01', status: 'todo' }, 'overdue')).toBe(true)
    expect(matchesDue({ due_date: '2020-01-01', status: 'done' }, 'overdue')).toBe(false)
    expect(matchesDue({ due_date: null, status: 'todo' }, 'none')).toBe(true)
  })
  it('matches today or the next seven days using local dates and excludes finished tasks', () => {
    const now = new Date(2026, 11, 28, 23, 30)
    const check = (due_date: string | null, due: 'today' | 'week', status: Task['status'] = 'todo') =>
      matchesDue({ due_date, status }, due, now)
    expect(check('2026-12-28', 'today')).toBe(true)
    expect(check('2026-12-27', 'today')).toBe(false)
    expect(check('2026-12-29', 'today')).toBe(false)
    expect(check('2026-12-28', 'week')).toBe(false)
    expect(check('2026-12-29', 'week')).toBe(true)
    expect(check('2027-01-04', 'week')).toBe(true)
    expect(check('2027-01-05', 'week')).toBe(false)
    expect(check('2026-12-27', 'week')).toBe(false)
    expect(check(null, 'today')).toBe(false)
    expect(check(null, 'week')).toBe(false)
    expect(check('2026-12-28', 'today', 'done')).toBe(false)
    expect(check('2027-01-04', 'week', 'done')).toBe(false)
    expect(matchesDue({ due_date: '2026-12-30', status: 'todo' }, 'soon', now)).toBe(true)
    expect(matchesDue({ due_date: '2026-12-31', status: 'todo' }, 'soon', now)).toBe(false)
  })
  it('counts and toggles', () => {
    expect(isFiltering(EMPTY_FILTERS)).toBe(false)
    expect(activeFilterCount({ ...EMPTY_FILTERS, due: ['overdue'], labelIds: ['a', 'b'] })).toBe(3)
    expect(toggleIn(['a'], 'a')).toEqual([])
    expect(toggleIn(['a'], 'b')).toEqual(['a', 'b'])
  })
})

describe('positions', () => {
  it('lands between neighbours, or past the end', () => {
    expect(between(10, 20)).toBe(15)
    expect(between(10, undefined)).toBe(10 + GAP)
    expect(between(undefined, 10)).toBe(10 - GAP)
    expect(between(undefined, undefined)).toBe(GAP)
  })
  it('finds the top of one column only', () => {
    const tasks = [task({ position: 500 }), task({ position: 100, status: 'done' })]
    expect(topOf(tasks, 'todo')).toBe(500 - GAP)
    expect(topOf(tasks, 'in_review')).toBe(GAP)
  })
  it('moves to a real column edge without touching another column or mutating the list', () => {
    const first = task({ id: 'first', position: 10 }), middle = task({ id: 'middle', position: 20 }), last = task({ id: 'last', position: 30 })
    const tasks = [middle, task({ id: 'other', status: 'in_progress', position: -1000 }), last, first, task({ id: 'done', status: 'done', position: 9999 })]
    expect(columnEdgePosition(tasks, middle, 'top')).toBe(10 - GAP)
    expect(columnEdgePosition(tasks, middle, 'bottom')).toBe(30 + GAP)
    expect(columnEdgePosition(tasks, first, 'top')).toBeUndefined()
    expect(columnEdgePosition(tasks, last, 'bottom')).toBeUndefined()
    expect(columnEdgePosition(tasks, tasks[1], 'top')).toBeUndefined()
    expect(columnEdgePosition(tasks, task({ id: 'gone' }), 'bottom')).toBeUndefined()
    expect(tasks.map((t) => t.id)).toEqual(['middle', 'other', 'last', 'first', 'done'])
  })
  it('moves past ties using the same stable sort order as the board', () => {
    const a = task({ id: 'a', position: 10 }), b = task({ id: 'b', position: 10 })
    expect(columnEdgePosition([a, b], a, 'top')).toBeUndefined()
    expect(columnEdgePosition([a, b], b, 'top')).toBe(10 - GAP)
    expect(columnEdgePosition([a, b], a, 'bottom')).toBe(10 + GAP)
  })
})

describe('grouping the list', () => {
  const now = new Date(2026, 5, 10, 23, 30)
  const person = (id: string, name: string) => ({ id, name, color: '#2B6BE4', created_at: '' })
  const members = new Map(['z:Ana', 'a:Zoe'].map((x) => x.split(':')).map(([id, name]) => [id, person(id, name)]))
  const labels = new Map([['bug', person('bug', 'Bug')]])
  const show = (tasks: Task[], by: Grouping, sort: Parameters<typeof groupTasks>[2] = 'board') =>
    groupTasks(tasks, by, sort, { members, labels }, now).map((g) => `${g.name}: ${g.tasks.map((t) => t.id).join(' ')}`)

  it('sorts due dates into calendar days, soonest first, and never calls finished work overdue', () => {
    const due = (id: string, due_date: string | null, over: Partial<Task> = {}) => task({ id, due_date, ...over })
    const tasks = [
      due('later', '2026-06-18'), due('week2', '2026-06-17'), due('week1', '2026-06-11'), due('today', '2026-06-10'),
      due('late', '2026-06-09', { position: 1 }), due('older', '2025-12-31', { position: 9 }), due('never', null), due('finished', '2026-06-01', { status: 'done' }),
    ]
    const groups = ['Overdue: older late', 'Today: today', 'Next 7 days: week1 week2', 'Later: later', 'No due date: never', 'Finished: finished']
    expect(show(tasks, 'due')).toEqual(groups)
    expect(show([tasks[6]], 'due')).toEqual(['No due date: never'])
  })
  it('puts a shared task under each person, by name, and finished tasks last', () => {
    const tasks = [
      task({ id: 'both', assignee_ids: ['z', 'a'], status: 'done', position: 1 }),
      task({ id: 'zoe', assignee_ids: ['a'], position: 5 }),
      task({ id: 'nobody' }),
      task({ id: 'removed', assignee_ids: ['gone'], status: 'in_progress' }),
    ]
    expect(show(tasks, 'person')).toEqual(['Ana: both', 'Zoe: zoe both', 'Nobody assigned: nobody removed'])
    expect(show(tasks, 'person', 'newest')[1]).toBe('Zoe: zoe both')
  })
  it('follows the board column by column inside a priority or label', () => {
    const tasks = [
      task({ id: 'review', status: 'in_review', position: 1, priority: 'high', label_ids: ['bug'] }),
      task({ id: 'todo2', position: 9, priority: 'high' }),
      task({ id: 'todo1', position: 2, priority: 'high', label_ids: ['bug'] }),
      task({ id: 'low', priority: 'low' }),
    ]
    expect(show(tasks, 'priority')).toEqual(['High: todo1 todo2 review', 'Low: low'])
    expect(show(tasks, 'label')[0]).toBe('Bug: todo1 review')
  })
  it('shows each task once in an ungrouped list and sorts across statuses', () => {
    const tasks = [
      task({ id: 'done', status: 'done', title: 'Alpha', due_date: '2026-06-01', position: 1, assignee_ids: ['z', 'a'] }),
      task({ id: 'todo', status: 'todo', title: 'Zulu', due_date: '2026-06-15', position: 8 }),
      task({ id: 'review', status: 'in_review', title: 'Beta', due_date: '2026-06-05', position: 2 }),
      task({ id: 'doing', status: 'in_progress', title: 'Gamma', due_date: null, position: 4 }),
    ]
    expect(show(tasks, 'none', 'title')).toEqual(['All tasks: done review doing todo'])
    expect(show(tasks, 'none', 'due')).toEqual(['All tasks: done review todo doing'])
    expect(show(tasks, 'none', 'board')).toEqual(['All tasks: todo doing review done'])
    expect(show([], 'none')).toEqual([])
    expect(tasks.map(t => t.id)).toEqual(['done', 'todo', 'review', 'doing'])
  })
  it('loses no task, whichever way it groups', () => {
    const tasks = Array.from({ length: 40 }, (_, i) =>
      task({ id: `t${i}`, status: (['todo', 'done', 'in_review', 'in_progress'] as const)[i % 4], priority: (['high', 'low', 'normal'] as const)[i % 3], due_date: i % 5 ? `2026-06-${10 + (i % 15)}` : null, assignee_ids: i % 2 ? ['z', 'a'] : [], label_ids: i % 3 ? [] : ['bug'] }),
    )
    for (const by of ['status', 'due', 'person', 'priority', 'label', 'none'] as const) {
      const ids = groupTasks(tasks, by, 'priority', { members, labels }, now).flatMap((g) => g.tasks.map((t) => t.id))
      expect(new Set(ids).size, by).toBe(40)
    }
  })
})

describe('sorting', () => {
  const tasks = [
    task({ id: 'a', position: 1, priority: 'low', created_at: '2026-01-01' }),
    task({ id: 'b', position: 2, due_date: '2026-02-01', created_at: '2026-01-03' }),
    task({ id: 'c', position: 3, due_date: '2026-01-15', priority: 'high', created_at: '2026-01-02' }),
  ]
  it.each([['board', 'abc'], ['due', 'cba'], ['priority', 'cba'], ['newest', 'bca'], ['oldest', 'acb']] as const)('by %s', (sort, order) =>
    expect(sortTasks(tasks, sort).map((t) => t.id).join('')).toBe(order))

  it('sorts by title without case sensitivity, using natural numbers and board order on ties', () => {
    const input = [
      task({ id: 'a', title: 'Task 10', position: 1 }),
      task({ id: 'b', title: 'task 2', position: 4 }),
      task({ id: 'c', title: 'Task 2', position: 2 }),
      task({ id: 'd', title: 'Alpha', position: 3 }),
    ]
    expect(sortTasks(input, 'title').map((t) => t.id)).toEqual(['d', 'c', 'b', 'a'])
    expect(input.map((t) => t.id)).toEqual(['a', 'b', 'c', 'd'])
  })
})

describe('calendar', () => {
  it('accepts exact local dates only, including leap days and four-digit year bounds', () => {
    expect(parseCalendarDate('2028-02-29')).toEqual(new Date(2028, 1, 29))
    expect(parseCalendarDate('0001-01-01')?.getFullYear()).toBe(1)
    expect(parseCalendarDate('9999-12-31')?.getFullYear()).toBe(9999)
    for (const invalid of ['', '2027-02-29', '2026-02-31', '0000-01-01', '10000-01-01',
      '2026-00-01', '2026-13-01', '2026-6-01', '2026-06-10T12:00Z', ' 2026-06-10']) {
      expect(parseCalendarDate(invalid)).toBeNull()
    }
  })
  const span = (month: Date, start: 0 | 1 | 6 = 0) => {
    const weeks = monthWeeks(month, start)
    expect(weeks.every((w) => w.length === 7)).toBe(true)
    return [weeks[0][0].iso, weeks.at(-1)![6].iso, weeks.length]
  }
  it('pads a month to whole weeks, starting on the right day', () => {
    expect(span(new Date(2026, 11, 22))).toEqual(['2026-11-29', '2027-01-02', 5])
    expect(span(new Date(2026, 11, 22), 1)).toEqual(['2026-11-30', '2027-01-03', 5])
    expect(span(new Date(2026, 1, 1))).toEqual(['2026-02-01', '2026-02-28', 4]) // fits exactly
    expect(span(new Date(2026, 7, 1), 0)).toEqual(['2026-07-26', '2026-09-05', 6])
  })
  it('lists each day once and knows which belong to the month', () => {
    const days = monthWeeks(new Date(2026, 2, 1)).flat() // clocks change in March in many places
    expect(new Set(days.map((d) => d.iso)).size).toBe(days.length)
    expect(days.filter((d) => d.inMonth)).toHaveLength(31)
  })
  it('moves by whole months from the end of a long one', () => {
    expect(shiftMonth(new Date(2026, 0, 31), 1)).toEqual(new Date(2026, 1, 1))
    expect(shiftMonth(new Date(2026, 0, 31), -1)).toEqual(new Date(2025, 11, 1))
  })
  it('shows the week around a day, and names the month or year only when it changes', () => {
    const label = (y: number, m: number, d: number, start: 0 | 1 = 0) => weekLabel(weekOf(new Date(y, m, d), start))
    expect(weekOf(new Date(2026, 2, 11)).map((d) => d.iso.slice(5))).toEqual(['03-08', '03-09', '03-10', '03-11', '03-12', '03-13', '03-14'])
    expect(weekOf(new Date(2026, 2, 8), 1)[0].iso).toBe('2026-03-02')
    expect([label(2026, 5, 10), label(2026, 5, 30), label(2026, 11, 31)]).toEqual(['June 7 – 13, 2026', 'Jun 28 – Jul 4, 2026', 'Dec 27, 2026 – Jan 2, 2027'])
  })
  it('opens on this week when its month is in view, or the month’s first', () => {
    const today = new Date(2026, 5, 10)
    expect(weekWithin(new Date(2026, 5, 28), today)).toEqual(today)
    expect(weekWithin(new Date(2026, 7, 20), today)).toEqual(new Date(2026, 7, 1))
  })
  it('starts weeks where the viewer does, and on Sunday if it can’t tell', () => {
    expect([localWeekStart('en-US'), localWeekStart('de-DE'), localWeekStart('not a locale')]).toEqual([0, 1, 0])
  })
  it('groups by due date with unfinished, important work first', () => {
    const days = tasksByDay([
      task({ id: 'done', due_date: '2026-01-02', status: 'done', priority: 'high' }),
      task({ id: 'low', due_date: '2026-01-02', priority: 'low' }),
      task({ id: 'second', due_date: '2026-01-02', position: 2 }),
      task({ id: 'first', due_date: '2026-01-02', position: 1 }),
      task({ id: 'undated' }),
    ])
    expect([...days].map(([day, list]) => [day, list.map((t) => t.id)])).toEqual([['2026-01-02', ['first', 'second', 'low', 'done']]])
  })
  it('lists unfinished tasks without a date, important first', () => {
    const list = undatedTasks([
      task({ id: 'low', priority: 'low' }),
      task({ id: 'high', priority: 'high' }),
      task({ id: 'done', status: 'done' }),
      task({ id: 'dated', due_date: '2026-01-02' }),
    ])
    expect(list.map((t) => t.id)).toEqual(['high', 'low'])
  })
})

describe('links in comments', () => {
  const links = (s: string) => linkify(s).filter((p) => p.href).map((p) => p.href)
  it('finds links and leaves sentence punctuation out', () => {
    expect(links('See https://a.com/x?y=1. Or (https://b.com), thanks')).toEqual(['https://a.com/x?y=1', 'https://b.com'])
    expect(links('https://en.wikipedia.org/wiki/Stride_(music)')).toEqual(['https://en.wikipedia.org/wiki/Stride_(music)'])
  })
  it('never loses text or links anything but http', () => {
    const s = 'a javascript:alert(1) https://a.com b https://'
    expect(linkify(s).map((p) => p.text).join('')).toBe(s)
    expect(links(s)).toEqual(['https://a.com'])
  })
  it('lists each address once, by a short name', () => {
    expect(linksIn('https://www.a.com/ then http://b.com/x?y=1, https://www.a.com/ again')).toEqual([
      { href: 'https://www.a.com/', name: 'a.com' }, { href: 'http://b.com/x?y=1', name: 'b.com/x?y=1' },
    ])
    expect(linksIn('nothing here')).toEqual([])
  })
  it('leaves misleading or credential-bearing addresses as plain text', () => {
    const text = 'https://docs.example@other.example/a https://name:secret@example.com/ https://example.com\\path https:///example.com https://example.com/\u202ereversed and https://example.com/path/@name?email=a@b.com'
    expect(linkify(text).map((part) => part.text).join('')).toBe(text)
    expect(links(text)).toEqual(['https://example.com/path/@name?email=a@b.com'])
    expect(linksIn(text)).toEqual([{ href: 'https://example.com/path/@name?email=a@b.com', name: 'example.com/path/@name?email=a@b.com' }])
  })
})

describe('quick add', () => {
  const named = (id: string, name: string) => ({ id, name, color: '#000000', created_at: '' })
  const labels = [named('bug', 'Bug'), named('ux', 'UX research'), named('design', 'Design'), named('docs', 'Dev docs')]
  const members = [named('ava', 'Ava Chen'), named('leo', 'Leo Park'), named('leon', 'Leon')]
  const now = new Date(2026, 11, 23, 23, 30) // a Wednesday
  const read = (text: string, keep?: string[]) => {
    const { title, matches } = parseQuickAdd(text, { labels, members, keep, now })
    return { title, ...quickAddFields(matches) }
  }

  it('reads everything at once, in any order', () => {
    expect(read('Fix  #bug login @ava !high by friday')).toEqual({
      title: 'Fix login', due_date: '2026-12-25', priority: 'high', label_ids: ['bug'], assignee_ids: ['ava'],
    })
  })
  it.each([
    ['today', '2026-12-23'], ['Tomorrow', '2026-12-24'], ['due tomorrow', '2026-12-24'], ['next week', '2026-12-30'],
    ['in 3 days', '2026-12-26'], ['in a week', '2026-12-30'], ['in 2 weeks', '2027-01-06'],
    ['thursday', '2026-12-24'], ['on Tuesday', '2026-12-29'], ['this sunday', '2026-12-27'], ['wednesday', '2026-12-30'],
    ['Dec 23', '2026-12-23'], ['by Jan 5th', '2027-01-05'], ['14 march', '2027-03-14'], ['December 22', '2027-12-22'], ['feb 29', '2028-02-29'],
    ['2027-01-05', '2027-01-05'], ['due 2026-01-09', '2026-01-09'], ['on 2028-02-29', '2028-02-29'], ['by 2000-02-29', '2000-02-29'],
  ])('“Call Sam %s” is due %s', (when, due) => expect(read(`Call Sam ${when}`)).toMatchObject({ title: 'Call Sam', due_date: due }))
  it.each([
    'Prepare Monday report', 'Plan for tomorrow', 'Every friday', 'Make the most of every day', 'Check every box', 'Every other day', 'Move it from today', 'Tomorrow', 'Book May 45', 'Fix Feb 30',
    '2027-01-05', 'Fix 2027-02-29', 'Fix 2100-02-29', 'Fix 0000-01-01', 'Fix 2026-13-01', 'Fix 2026-04-31', 'Fix 2026-12-00',
    'Fix 2026-1-5', 'Fix 2026-01-05 notes', 'Fix build-2026-01-05', 'Open https://example.com/2026-01-05',
    'Review from 2026-01-05', 'Review 2026-01-05 to 2026-02-01', 'Review 2026-01-05 – 2026-02-01', 'Review 2026-01-05 2026-02-01',
    'Fix #42', 'Email ava@example.com', 'Ship it!', 'Ask @nobody', '#bug',
  ])('leaves “%s” alone', (title) => expect(read(title)).toEqual({ title, due_date: null, priority: 'normal', label_ids: [], assignee_ids: [] }))
  it.each([
    ['every friday', 'week', '2026-12-25'], ['every Wednesday', 'week', '2026-12-30'], ['every other friday', '2 weeks', '2026-12-25'],
    ['every day', 'day', '2026-12-23'], ['every weekday', 'weekday', '2026-12-23'],
    ['every week', 'week', null], ['every 2 weeks', '2 weeks', null], ['every other week', '2 weeks', null], ['Every month', 'month', null],
    ['every month on Jan 1', 'month', '2027-01-01'], ['Jan 1 every month', 'month', '2027-01-01'], ['tomorrow every week', 'week', '2026-12-24'], ['every month on 2027-01-05', 'month', '2027-01-05'],
    ['2027-01-05 every month', 'month', '2027-01-05'],
  ])('“Pay rent %s” repeats every %s, from %s', (when, repeat, due) => {
    expect(read(`Pay rent ${when}`)).toMatchObject({ title: 'Pay rent', due_date: due })
    expect(quickAddRepeat(parseQuickAdd(`Pay rent ${when}`, { labels, members, now }).matches)).toBe(repeat)
  })
  it('starts a weekday repeat on Monday when it is the weekend', () => {
    const { matches } = parseQuickAdd('Stand-up every weekday', { labels, members, now: new Date(2026, 11, 26, 9) })
    expect(quickAddFields(matches).due_date).toBe('2026-12-28')
  })
  it('leaves a repeat in the title when asked, or when the task is already done', () => {
    expect(read('Water plants every friday', ['every friday'])).toMatchObject({ title: 'Water plants every friday', due_date: null })
    expect(parseQuickAdd('Water plants every friday', { labels, members, now, done: true })).toEqual({ title: 'Water plants every friday', matches: [] })
  })
  it('keeps a word that belongs to the title', () => expect(read('Carry on tomorrow').title).toBe('Carry on'))
  it('matches names by first name, without spaces, or by their start when only one fits', () => {
    expect(read('A #uxresearch #UX-Research @AvaChen').label_ids).toEqual(['ux'])
    expect(read('A #dev @leo')).toMatchObject({ title: 'A', label_ids: ['docs'], assignee_ids: ['leo'] })
    expect(read('A #de @le').title).toBe('A #de @le') // Design or Dev docs? Leo or Leon?
  })
  it('puts back what the user wants in the title', () => {
    expect(read('Release 2027-01-05', ['2027-01-05'])).toMatchObject({ title: 'Release 2027-01-05', due_date: null })
    expect(read('Release 2026-01-05 due 2027-01-05')).toMatchObject({ title: 'Release 2026-01-05', due_date: '2027-01-05' })
    expect(read('Fix #bug friday', ['friday'])).toMatchObject({ title: 'Fix friday', due_date: null, label_ids: ['bug'] })
    expect(read('Fix #bug friday', ['#bug'])).toMatchObject({ title: 'Fix #bug', due_date: '2026-12-25', label_ids: [] })
  })
})

describe('changing several tasks', () => {
  const a = task({ id: 'a', position: 10, due_date: '2026-01-02' })
  const b = task({ id: 'b', status: 'in_progress', position: 20, label_ids: ['bug'] })
  const c = task({ id: 'c', status: 'done', position: 5, assignee_ids: ['mia'] })
  const all = [a, b, c]

  it('sorts a column by trading places, and saves only the tasks that move', () => {
    const column = [
      task({ id: 'later', position: 10, due_date: '2026-03-01' }),
      task({ id: 'undated', position: 20, priority: 'high' }),
      task({ id: 'soon', position: 30.5, due_date: '2026-02-01' }),
      task({ id: 'last', position: 40, priority: 'low' }),
    ]
    const sort = (tasks: Task[], sortBy: 'due' | 'priority') => bulkEdits(tasks, { sortBy }, tasks).map((e) => [e.task.id, e.patch])
    expect(sort(column, 'due')).toEqual([['soon', { position: 10 }], ['later', { position: 20 }], ['undated', { position: 30.5 }]])
    expect(sort(column, 'priority')).toEqual([['undated', { position: 10 }], ['later', { position: 20 }]])
    const sorted = column.map((t) => ({ ...t, ...bulkEdits(column, { sortBy: 'due' }, column).find((e) => e.task.id === t.id)?.patch }))
    expect(sort(sorted, 'due')).toEqual([])
    // Two tasks in one place, from an old import, get places of their own.
    expect(sort([{ ...column[0], position: 5 }, { ...column[2], position: 5 }], 'due')).toEqual([['later', { position: 5 + 1024 }]])
  })

  it('sorts a column by actual logged minutes, not estimates, and only changes positions', () => {
    const column = [
      task({ id: 'estimated', position: 10, description: 'Takes 5h' }),
      task({ id: 'short', position: 20, description: 'Spent 30m' }),
      task({ id: 'long', position: 30, description: 'Spent 2h' }),
      task({ id: 'tie', position: 40, description: 'Takes 15m\n\nSpent 2h' }),
    ]
    const other = task({ id: 'other', status: 'in_progress', position: 10, description: 'Spent 9h' })
    const edits = bulkEdits(column, { sortBy: 'logged' }, [...column, other])
    expect(edits.map(({ task, patch }) => [task.id, patch])).toEqual([
      ['long', { position: 10 }], ['tie', { position: 20 }], ['short', { position: 30 }], ['estimated', { position: 40 }],
    ])
    expect(edits.map(undoOf)).toEqual([{ position: 30 }, { position: 40 }, { position: 20 }, { position: 10 }])
  })

  it('moves tasks to the top of the column in the order given, and skips ones already there', () => {
    const edits = bulkEdits([a, b, c], { status: 'done' }, all)
    expect(edits.map((e) => [e.task.id, e.patch.status])).toEqual([['a', 'done'], ['b', 'done']])
    const [first, second] = edits.map((e) => e.patch.position!)
    expect(first).toBeLessThan(second)
    expect(second).toBeLessThan(c.position)
  })
  it('adds a label or person without dropping the ones already there', () => {
    expect(bulkEdits(all, { addLabel: 'bug' }, all).map((e) => e.patch)).toEqual([{ label_ids: ['bug'] }, { label_ids: ['bug'] }])
    expect(bulkEdits([c], { addMember: 'leo' }, all)[0].patch).toEqual({ assignee_ids: ['mia', 'leo'] })
  })
  it('removes only the chosen link, skips tasks without it, and keeps undo exact', () => {
    const mixed = task({ id: 'mixed', label_ids: ['bug', 'feature'], assignee_ids: ['mia', 'leo'] })
    const board = [a, b, c, mixed]
    const labels = bulkEdits(board, { removeLabel: 'bug' }, board)
    expect(labels.map((e) => [e.task.id, e.patch])).toEqual([['b', { label_ids: [] }], ['mixed', { label_ids: ['feature'] }]])
    const people = bulkEdits([a, mixed], { removeMember: 'mia' }, board)
    expect(people.map((e) => [e.task.id, e.patch])).toEqual([['mixed', { assignee_ids: ['leo'] }]])
    expect(undoOf(labels[1])).toEqual({ label_ids: ['bug', 'feature'] })
    expect(undoOf(people[0])).toEqual({ assignee_ids: ['mia', 'leo'] })
    expect(mixed.label_ids).toEqual(['bug', 'feature'])
    expect(mixed.assignee_ids).toEqual(['mia', 'leo'])
    expect(bulkEdits(board, { removeLabel: 'absent' }, board)).toEqual([])
    expect(bulkEdits(board, { removeMember: 'absent' }, board)).toEqual([])
  })
  it('sets priority and due date only where they differ', () => {
    expect(bulkEdits(all, { priority: 'normal' }, all)).toEqual([])
    expect(bulkEdits(all, { due_date: null }, all).map((e) => e.task.id)).toEqual(['a'])
  })
  it('starts from the current tasks when the selection on screen is out of date', () => {
    const old = task({ id: 'a', due_date: '2030-05-11', label_ids: [] })
    const now = [{ ...old, due_date: '2030-05-04', label_ids: ['bug'] }]
    const [shift] = bulkEdits([old], { shiftDueBy: -1 }, now)
    expect(shift.patch).toEqual({ due_date: '2030-05-03' })
    expect(undoOf(shift)).toEqual({ due_date: '2030-05-04' })
    expect(bulkEdits([old], { addLabel: 'design' }, now)[0].patch).toEqual({ label_ids: ['bug', 'design'] })
  })

  it('shifts each open due date by calendar days, skips undated and finished work, and keeps undo exact', () => {
    const first = task({ id: 'first', due_date: '2028-02-28' })
    const later = task({ id: 'later', status: 'in_progress', due_date: '2028-03-04' })
    const finished = task({ id: 'done', status: 'done', due_date: '2028-02-28' })
    const tasks = [first, later, finished, b]
    const edits = bulkEdits(tasks, { shiftDueBy: 7 }, tasks)
    expect(edits.map((e) => [e.task.id, e.patch])).toEqual([
      ['first', { due_date: '2028-03-06' }], ['later', { due_date: '2028-03-11' }],
    ])
    expect(edits.map(undoOf)).toEqual([{ due_date: '2028-02-28' }, { due_date: '2028-03-04' }])
    expect(bulkEdits([first], { shiftDueBy: 1 }, tasks)[0].patch).toEqual({ due_date: '2028-02-29' })
    expect(bulkEdits([later], { shiftDueBy: -7 }, tasks)[0].patch).toEqual({ due_date: '2028-02-26' })
    expect(bulkEdits([task({ due_date: '2027-12-31' })], { shiftDueBy: 1 }, tasks)[0].patch).toEqual({ due_date: '2028-01-01' })
    const invalid = [task({ due_date: 'not-a-date' }), task({ due_date: '2028-02-30' }), task({ due_date: '9999-12-31' })]
    expect(bulkEdits(invalid, { shiftDueBy: 1 }, invalid)).toEqual([])
    expect(bulkEdits([task({ due_date: '0001-01-01' })], { shiftDueBy: -1 }, tasks)).toEqual([])
  })
  it('undoes exactly the fields it changed', () => {
    const [edit] = bulkEdits([a], { status: 'done' }, all)
    expect(undoOf(edit)).toEqual({ status: 'todo', position: 10 })
    expect(undoOf(bulkEdits([a], { due_date: null }, all)[0])).toEqual({ due_date: '2026-01-02' })
  })
  it('selects a range in either direction, or just one row with nowhere to start', () => {
    expect(rangeBetween(['a', 'b', 'c', 'd'], 'b', 'd')).toEqual(['b', 'c', 'd'])
    expect(rangeBetween(['a', 'b', 'c', 'd'], 'c', 'a')).toEqual(['a', 'b', 'c'])
    expect(rangeBetween(['a', 'b'], null, 'b')).toEqual(['b'])
    expect(rangeBetween(['a', 'b'], 'gone', 'b')).toEqual(['b'])
  })
})
