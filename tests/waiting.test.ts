import { describe, expect, it } from 'vitest'
import { parseDescription, serializeDescription, withoutIds } from '../src/lib/checklist'
import { searchCommandTasks } from '../src/lib/commandSearch'
import { activeFilterCount, isFiltering, matchesFilters } from '../src/lib/filters'
import { nextTask, withRepeat } from '../src/lib/repeat'
import { tasksCsv } from '../src/lib/taskCsv'
import { EMPTY_FILTERS, type Filters, type Status, type Task } from '../src/lib/types'
import { heldUpBy, readyAfter, waitChoices, waitingTasks, withWaiting } from '../src/lib/waiting'

const task = (id: string, on: string[] = [], status: Status = 'todo') =>
  ({ id, title: `Task ${id}`, description: withWaiting('Notes', on), status, priority: 'normal', due_date: null, assignee_ids: [], label_ids: [], comment_count: 0 }) as unknown as Task
const ids = (list: Task[] = []) => list.map((t) => t.id)

describe('the waiting line', () => {
  it('survives a round trip beside everything else', () => {
    const text = 'Notes.\n\n- [x] First\n\nRepeats every week\n\nWaiting on #a-1, #b'
    const p = parseDescription(text)
    expect(p).toEqual({ prose: 'Notes.', items: [{ text: 'First', done: true }], repeat: 'week', waitsOn: ['a-1', 'b'] })
    expect(serializeDescription(p.prose, p.items, p.repeat, p.waitsOn)).toBe(text)
  })
  it('leaves ordinary sentences alone', () => {
    for (const text of ['Waiting on Sam', 'Waiting on #', 'Still Waiting on #a', 'Waiting on #a and #b'])
      expect(parseDescription(text)).toEqual({ prose: text, items: [] })
  })
  it('can be removed, and is kept when the repeat changes but not on the next task', () => {
    expect(withWaiting('Waiting on #a', [])).toBeNull()
    expect(withRepeat('Waiting on #a', 'day')).toBe('Repeats every day\n\nWaiting on #a')
    expect(nextTask(task('x', ['a']), 'day').description).toBe('Notes\n\nRepeats every day')
  })
})

describe('which tasks wait', () => {
  it('counts only unfinished tasks that still exist', () => {
    const waiting = waitingTasks([task('a'), task('b', [], 'done'), task('c', ['a', 'b', 'gone', 'c']), task('d', ['b']), task('e', ['a'], 'done')])
    expect([...waiting.keys()]).toEqual(['c'])
    expect(ids(waiting.get('c'))).toEqual(['a'])
  })
  it('filters ready and waiting work using all open dependencies, not just the visible tasks', () => {
    const all = [task('a'), task('b', [], 'done'), task('c', ['a', 'b', 'gone']), task('d', ['b']), task('e', ['a'], 'done')]
    const waiting = waitingTasks(all)
    const ready: Filters = { ...EMPTY_FILTERS, availability: ['ready'] }
    const held: Filters = { ...EMPTY_FILTERS, availability: ['waiting'] }
    expect(ids(all.filter((t) => matchesFilters(t, ready, waiting)))).toEqual(['a', 'd'])
    expect(ids(all.filter((t) => matchesFilters(t, held, waiting)))).toEqual(['c'])
    expect(ids(all.filter((t) => matchesFilters(t, { ...EMPTY_FILTERS, availability: ['ready', 'waiting'] }, waiting)))).toEqual(['a', 'c', 'd'])
    // Searching for a dependent must not make its hidden blocker disappear.
    expect(matchesFilters(all[2], { ...EMPTY_FILTERS, search: 'Task c', availability: ['ready'] }, waiting)).toBe(false)
    expect(matchesFilters(all[2], { ...EMPTY_FILTERS, search: 'Task c', availability: ['waiting'] }, waiting)).toBe(true)
    const finished = waitingTasks(all.map((t) => t.id === 'a' ? { ...t, status: 'done' as const } : t))
    expect(matchesFilters(all[2], { ...EMPTY_FILTERS, availability: ['ready'] }, finished)).toBe(true)
    expect(matchesFilters(all[2], { ...EMPTY_FILTERS, availability: ['waiting'] }, finished)).toBe(false)
    expect(activeFilterCount({ ...EMPTY_FILTERS, availability: ['waiting'] })).toBe(1)
    expect(isFiltering({ ...EMPTY_FILTERS, availability: ['ready'] })).toBe(true)
  })
  it('never offers a choice that would go in a circle', () => {
    const all = [task('a'), task('b', ['a']), task('c', ['b']), task('d'), task('e', [], 'done')]
    const waiting = waitingTasks(all)
    expect(ids(waitChoices(all[0], all, waiting))).toEqual(['d'])
    expect(ids(waitChoices(all[2], all, waiting))).toEqual(['a', 'd'])
    expect(ids(heldUpBy('a', all, waiting))).toEqual(['b'])
  })
  it('says what is ready only when nothing else is in the way', () => {
    const all = [task('a'), task('b'), task('c', ['a']), task('d', ['a', 'b'])]
    expect(ids(readyAfter(all[0], all))).toEqual(['c'])
  })
})

it('ids stay out of search and the spreadsheet', () => {
  const all = [task('abc'), task('x', ['abc', 'gone'])]
  expect(all.filter((t) => matchesFilters(t, { ...EMPTY_FILTERS, search: '#abc' }, waitingTasks(all)))).toEqual([])
  expect(searchCommandTasks([all[1]], '#abc')).toEqual([])
  expect(withoutIds(all[1].description)).toBe('Notes')
  const csv = tasksCsv([all[1]], [], [], all)
  expect(csv).toContain('Waiting on 1 task outside export')
  expect(csv).not.toContain('Task abc')
  expect(csv).not.toContain('#')
  const full = tasksCsv(all, [], [])
  expect(full).toContain('Waiting on Task abc')
  expect(full).not.toContain('#')
})

it('keeps authored code literal while hiding real dependency metadata from search', () => {
  const code = '```text\nWaiting on #literal-example\n```'
  const note = `Before\n\n${code}\n\nWaiting on #real-id\n\nAfter`
  const t = { ...task('x'), description: note }
  const lookups: string[] = []
  expect(withoutIds(note)).toBe(`Before\n\n${code}\n\n\nAfter`)
  expect(withoutIds(note, id => { lookups.push(id); return 'Real task title' })).toContain('Waiting on Real task title')
  expect(lookups).toEqual(['real-id'])
  expect(withoutIds(code)).toBe(code)
  expect(withoutIds('```\nWaiting on #real-id')).toBe('```')
  expect(searchCommandTasks([t], 'literal-example')).toEqual([t])
  expect(searchCommandTasks([t], 'real-id')).toEqual([])
  expect(matchesFilters(t, { ...EMPTY_FILTERS, search: 'literal-example' }, new Map())).toBe(true)
  expect(matchesFilters(t, { ...EMPTY_FILTERS, search: 'real-id' }, new Map())).toBe(false)
})
