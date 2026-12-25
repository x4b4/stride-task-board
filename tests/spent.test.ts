import { describe, expect, it } from 'vitest'
import { changeDescription, parseDescription, serializeDescription, toggleChecklistItem } from '../src/lib/checklist'
import { withEstimate, withMoreSpent } from '../src/lib/estimate'
import { countTime, newTimer, parseFocusSession, pause, start } from '../src/lib/focusTimer'
import { nextTask, withRepeat } from '../src/lib/repeat'
import { copyTask } from '../src/lib/taskCopy'
import type { Task } from '../src/lib/types'
import { withWaiting } from '../src/lib/waiting'

const min = 60_000
const full = 'Notes.\n\n- [x] First\n\nTakes 1h 30m\n\nSpent 25m\n\nRepeats every week\n\nWaiting on #a'

describe('time spent', () => {
  it('is kept in a line of its own, through every other change', () => {
    const { prose, items, repeat, waitsOn, estimate, spent } = parseDescription(full)
    expect([prose, estimate, spent]).toEqual(['Notes.', 90, 25])
    expect(serializeDescription(prose, items, repeat, waitsOn, estimate, spent)).toBe(full)
    for (const text of [toggleChecklistItem(full, 0), withRepeat(full, undefined), withWaiting(full, []), withEstimate(full, 15)]) expect(parseDescription(text).spent).toBe(25)
    for (const text of ['Spent 2h on this', 'Spent', 'Spent 0m']) expect(parseDescription(text)).toEqual({ prose: text, items: [] })
  })
  it('adds up, can be cleared and never grows past what can be read back', () => {
    expect(parseDescription(withMoreSpent(full, 50)).spent).toBe(75)
    expect(withMoreSpent(null, 5)).toBe('Spent 5m')
    expect(changeDescription('Spent 5m', { spent: undefined })).toBeNull()
    expect(parseDescription(withMoreSpent('Spent 99h 50m', 50)).spent).toBe(5999)
  })
  it('starts from nothing on a copy or the next repeat', () => {
    const task = { title: 'T', description: full, due_date: null, priority: 'normal', assignee_ids: [], label_ids: [] } as unknown as Task
    for (const made of [copyTask(task), nextTask(task, 'week')]) {
      expect(parseDescription(made.description!).spent).toBeUndefined()
      expect(parseDescription(made.description!).estimate).toBe(90)
    }
  })
})

describe('counting a focus timer', () => {
  it('counts each minute once, whatever stops it', () => {
    const first = countTime(pause(start(newTimer(25), 0), 10 * min), 10 * min)
    expect(first.minutes).toBe(10)
    expect(countTime(first.timer, 60 * min).minutes).toBe(0)
    const over = countTime(start(first.timer, 60 * min), 500 * min)
    expect(over.minutes).toBe(15)
    // Started again, it's a new run.
    expect(countTime(pause(start(over.timer, 500 * min), 505 * min), 505 * min).minutes).toBe(5)
  })
  it('keeps the odd seconds between short runs, and ignores a slip', () => {
    let { minutes, timer } = countTime(pause(start(newTimer(25), 0), 20_000), 20_000)
    expect(minutes).toBe(0)
    ;({ minutes, timer } = countTime(pause(start(timer, 0), 20_000), 20_000))
    expect(minutes).toBe(1)
    expect(countTime(pause(start(timer, 0), 20_000), 20_000).minutes).toBe(0)
  })
  it('remembers what it counted after a refresh', () => {
    const { timer } = countTime(pause(start(newTimer(25), 0), 10 * min), 10 * min)
    const read = (counted: unknown) => parseFocusSession(JSON.stringify({ workspaceId: 'a', taskId: 't', timer: { ...timer, counted } }), 'a', 0)
    expect(countTime(read(timer.counted)!.timer, 10 * min).minutes).toBe(0)
    expect(read(-1)).toBeNull()
    expect(read(26 * min)).toBeNull()
  })
})
