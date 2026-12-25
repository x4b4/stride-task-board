import { describe, expect, it } from 'vitest'
import { parseDescription, putStepBack, serializeDescription, takeStep, toggleChecklistItem } from '../src/lib/checklist'
import { formatEstimate, formatHours, parseEstimate } from '../src/lib/duration'
import { totalEstimate, withEstimate } from '../src/lib/estimate'
import { parseQuickAdd, quickAddEstimate } from '../src/lib/quickAdd'
import { nextTask, withRepeat } from '../src/lib/repeat'
import { copyTask } from '../src/lib/taskCopy'
import { listedTasks, parseTaskList } from '../src/lib/taskList'
import type { Task } from '../src/lib/types'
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
