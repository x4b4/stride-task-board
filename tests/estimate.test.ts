import { describe, expect, it } from 'vitest'
import { parseDescription, putStepBack, serializeDescription, takeStep, toggleChecklistItem } from '../src/lib/checklist'
import { formatEstimate, formatHours, parseEstimate } from '../src/lib/duration'
import { loggedTime, timeFilterOf, totalEstimate, withEstimate } from '../src/lib/estimate'
import { activeFilterCount, isFiltering, matchesFilters } from '../src/lib/filters'
import { parseQuickAdd, quickAddEstimate } from '../src/lib/quickAdd'
import { nextTask, withRepeat } from '../src/lib/repeat'
import { parseSavedFilters, sameFilters } from '../src/lib/savedFilters'
import { sortTasks } from '../src/lib/sort'
import { copyTask } from '../src/lib/taskCopy'
import { listedTasks, parseTaskList } from '../src/lib/taskList'
import { EMPTY_FILTERS, type Task, type TimeFilter } from '../src/lib/types'
import { withWaiting } from '../src/lib/waiting'

const full = 'Notes.\n\n- [x] First\n- [ ] Second\n\nTakes 1h 30m\n\nRepeats every week\n\nWaiting on #a'

describe('estimates', () => {
  it('reads the ways people write a length', () => {
    for (const [text, minutes] of [['2h', 120], ['1h 30m', 90], ['1h30', 90], ['1.5h', 90], ['1,5 h', 90], ['45m', 45], ['90 min', 90], ['2 hours', 120]] as const) expect(parseEstimate(text)).toBe(minutes)
    for (const text of ['', '2', 'soon', '0h', '0m', '200h', '-1h', '2h ago']) expect(parseEstimate(text)).toBeUndefined()
  })
  it('writes one that reads back the same', () => {
    for (const m of [1, 15, 59, 60, 61, 90, 600, 5999]) {
      expect(parseEstimate(formatEstimate(m))).toBe(m)
      expect(parseDescription(withEstimate(null, m)).estimate).toBe(m)
    }
  })
  it('shortens a total', () => {
    expect([45, 60, 90, 225, 600].map(formatHours)).toEqual(['45m', '1h', '1.5h', '3.8h', '10h'])
  })
  it('is kept in a line of its own, and prose that looks similar is left alone', () => {
    const { prose, items, repeat, waitsOn, estimate } = parseDescription(full)
    expect([prose, items.length, repeat, waitsOn, estimate]).toEqual(['Notes.', 2, 'week', ['a'], 90])
    expect(serializeDescription(prose, items, repeat, waitsOn, estimate)).toBe(full)
    for (const text of ['Takes 2h at most', 'Takes a while', 'Takes', 'It Takes 2h', 'Takes 0m']) expect(parseDescription(text)).toEqual({ prose: text, items: [] })
  })
  it('survives every other change to the task', () => {
    const removed = takeStep(full, 0, 'First')!
    for (const text of [toggleChecklistItem(full, 1), removed.description, putStepBack(removed.description, 0, { text: 'First', done: true }), withRepeat(full, 'day'), withWaiting(full, [])]) expect(parseDescription(text).estimate).toBe(90)
    const task = { title: 'T', description: full, due_date: null, priority: 'normal', assignee_ids: [], label_ids: [] } as unknown as Task
    expect(parseDescription(nextTask(task, 'week').description!).estimate).toBe(90)
    expect(parseDescription(copyTask(task).description!).estimate).toBe(90)
    expect(withEstimate('Takes 2h', undefined)).toBeNull()
  })
  it('adds up, counting tasks without one as nothing', () => {
    expect(totalEstimate([{ description: full }, { description: null }, { description: 'Takes 45m' }])).toBe(135)
  })
  it('totals logged time separately from estimates and ignores missing logs and code examples', () => {
    const tasks = ['Takes 2h', 'Spent 45m', 'Takes 15m\n\nSpent 1h 30m', null, '```\nSpent 5h\n```'].map(description => ({ description }))
    expect(loggedTime(tasks)).toEqual({ minutes: 135, logged: 2 })
    expect(loggedTime(tasks.filter((_, index) => index === 0 || index === 3))).toEqual({ minutes: 0, logged: 0 })
    expect(loggedTime([])).toEqual({ minutes: 0, logged: 0 })
  })
  it('is understood by quick add and pasted lists', () => {
    const people = { members: [], labels: [] }
    const read = parseQuickAdd('Write report ~1h30m !high friday', people)
    expect([read.title, quickAddEstimate(read.matches)]).toEqual(['Write report', 90])
    expect(parseQuickAdd('About ~50 people', people).title).toBe('About ~50 people')
    expect(parseQuickAdd('Report ~2h', { ...people, keep: ['~2h'] }).title).toBe('Report ~2h')
    const { tasks } = parseTaskList('- Report ~2h\n  - Draft', people)
    expect(listedTasks(tasks, 'todo', [])[0].description).toBe('- [ ] Draft\n\nTakes 2h')
  })
})

describe('finding tasks by time needed', () => {
  const task = (id: string, description: string | null, position = 0) =>
    ({ id, title: id, description, position, status: 'todo', due_date: null, priority: 'normal', label_ids: [], assignee_ids: [] }) as unknown as Task
  const tasks = [task('none', null, 1), task('long', 'Takes 2h 1m', 2), task('two', 'Takes 2h', 3), task('half', 'Takes 30m', 4), task('quick', 'Takes 5m', 5), task('over', 'Takes 31m', 6)]

  it('puts each length in one group', () => {
    expect(tasks.map(timeFilterOf)).toEqual(['none', 'long', 'medium', 'short', 'short', 'medium'])
  })
  it('filters, and adds up with other choices', () => {
    const ids = (time: TimeFilter[], search = '') => tasks.filter((t) => matchesFilters(t, { ...EMPTY_FILTERS, search, time }, new Map())).map((t) => t.id)
    expect(ids([])).toHaveLength(6)
    expect(ids(['short'])).toEqual(['half', 'quick'])
    expect(ids(['none', 'long'])).toEqual(['none', 'long'])
    expect(ids(['short'], 'half')).toEqual(['half'])
    expect(activeFilterCount({ ...EMPTY_FILTERS, time: ['short', 'none'] })).toBe(2)
    expect(isFiltering({ ...EMPTY_FILTERS, time: ['short'] })).toBe(true)
  })
  it('filters recorded time independently from estimates and status', () => {
    const records = [task('only-estimate','Takes 2h'), task('only-log','Spent 45m'),
      {...task('both','Takes 30m\nSpent 1h'),status:'done' as const}, task('literal','```text\nSpent 3h\n```')]
    const ids = (filters: Partial<typeof EMPTY_FILTERS>) => records.filter(t => matchesFilters(t, {...EMPTY_FILTERS,...filters}, new Map())).map(t=>t.id)
    expect(ids({logged:['logged']})).toEqual(['only-log','both'])
    expect(ids({logged:['unlogged']})).toEqual(['only-estimate','literal'])
    expect(ids({logged:['logged'],time:['none']})).toEqual(['only-log'])
    expect(ids({logged:['logged','unlogged'],time:['short']})).toEqual(['both'])
    expect(ids({logged:['logged'],statuses:['done']})).toEqual(['both'])
    expect(activeFilterCount({...EMPTY_FILTERS,logged:['logged'],time:['short']})).toBe(2)
  })
  it('sorts shortest first, with no time last', () => {
    expect(sortTasks(tasks, 'shortest').map((t) => t.id)).toEqual(['quick', 'half', 'over', 'two', 'long', 'none'])
  })
  it('sorts actual logged time, not estimates, with unlogged tasks last and board order for ties', () => {
    const logged = [
      task('estimated', 'Takes 4h', 1),
      task('longest', 'Spent 2h', 7),
      task('same-later', 'Takes 15m\n\nSpent 45m', 5),
      task('none', null, 2),
      task('same-earlier', 'Spent 45m', 3),
      task('short', 'Takes 8h\n\nSpent 5m', 4),
    ]
    expect(sortTasks(logged, 'logged').map(t => t.id)).toEqual(['longest', 'same-earlier', 'same-later', 'short', 'estimated', 'none'])
    expect(logged.map(t => t.id)).toEqual(['estimated', 'longest', 'same-later', 'none', 'same-earlier', 'short'])
  })
  it('saves the choice, and filters saved before it still open', () => {
    const { time: _missing, ...older } = { ...EMPTY_FILTERS, search: 'plan' }
    const read = (filters: object) => parseSavedFilters(JSON.stringify([{ name: 'A', filters }]))[0]?.filters
    expect(read(older)).toEqual({ ...EMPTY_FILTERS, search: 'plan' })
    expect(read({ ...EMPTY_FILTERS, time: ['short', 'short'] })).toEqual({ ...EMPTY_FILTERS, time: ['short'] })
    expect(read({ ...EMPTY_FILTERS, time: ['soon'] })).toBeUndefined()
    expect(sameFilters({ ...EMPTY_FILTERS, time: ['short'] }, EMPTY_FILTERS)).toBe(false)
  })
})
