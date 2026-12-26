import { describe, expect, it } from 'vitest'
import { canStandup, standupTurns, standupWaitingNote } from '../src/lib/standup'
import type { Status, Task, TeamMember } from '../src/lib/types'
import { waitingTasks } from '../src/lib/waiting'

const now = new Date(2026, 11, 23, 10)
const task = (id: string, status: Status, who: string[], more: Partial<Task> = {}): Task => ({
  id, user_id: 'u', title: id, description: null, status, priority: 'normal', due_date: null, position: 1,
  created_at: '2026-12-01T09:00:00.000Z', updated_at: '2026-12-01T09:00:00.000Z', assignee_ids: who, label_ids: [], comment_count: 0, ...more,
})
const members = ['ava', 'leo', 'mia'].map((id) => ({ id, name: id, color: '', created_at: '' }) as TeamMember)
const turns = (tasks: Task[], finished: Task[] = []) =>
  standupTurns(tasks, finished, members, waitingTasks(tasks), now).map((t) => ({
    who: t.member?.id ?? null, finished: t.finished.map((x) => x.id), doing: t.doing.map((x) => x.id), waiting: t.waiting.map((x) => x.id), next: t.next.map((x) => x.id),
  }))

describe('stand-up', () => {
  it('offers a stand-up for possibly recent finished work without inventing a completion', () => {
    const recent = task('recent', 'done', ['ava'], { updated_at: now.toISOString() })
    const old = task('old', 'done', ['ava'])
    expect(canStandup([recent], now)).toBe(true)
    expect(canStandup([old], now)).toBe(false)
    expect(canStandup([task('open', 'todo', ['ava'])], now)).toBe(true)
    expect(canStandup([], now)).toBe(false)
    expect(turns([recent])).toEqual([]) // the history still has to confirm it
    expect(turns([recent], [recent])[0].finished).toEqual(['recent'])
  })

  it('names only selected blockers and counts every other blocker once', () => {
    const a = task('a', 'todo', ['ava'], { title: 'Selected blocker' })
    const b = task('b', 'todo', ['leo'], { title: 'Outside blocker' })
    const c = task('c', 'todo', ['mia'], { title: 'Another outside blocker' })
    expect(standupWaitingNote([a, b], new Set(['a']))).toBe('on Selected blocker, 1 task outside selection')
    expect(standupWaitingNote([a, b, c, b], new Set(['a']))).toBe('on Selected blocker, 2 tasks outside selection')
    expect(standupWaitingNote([b, c], new Set())).toBe('on 2 tasks outside selection')
    expect(standupWaitingNote([a], new Set(['a']))).toBe('on Selected blocker')
    expect(standupWaitingNote([], new Set())).toBe('')
  })

  it('goes round the team in order, and skips anyone with nothing', () => {
    const done = task('done', 'done', ['leo'])
    expect(turns([task('b', 'in_review', ['leo']), task('a', 'todo', ['ava']), done], [done])).toEqual([
      { who: 'ava', finished: [], doing: [], waiting: [], next: ['a'] },
      { who: 'leo', finished: ['done'], doing: ['b'], waiting: [], next: [] },
    ])
  })
  it('leaves out old finished tasks', () => expect(turns([task('old', 'done', ['ava'])])).toEqual([]))
  it('brings up a shared task for both, and tasks nobody has last', () => {
    const found = turns([task('free', 'todo', []), task('both', 'in_progress', ['mia', 'ava'])])
    expect(found.map((t) => t.who)).toEqual(['ava', 'mia', null])
    expect(found.map((t) => [...t.doing, ...t.next])).toEqual([['both'], ['both'], ['free']])
  })
  it('counts a task as nobody’s when its person is gone', () => expect(turns([task('left', 'todo', ['deleted'])]).map((t) => t.who)).toEqual([null]))
  it('puts waiting tasks on their own, started or not', () => {
    const on = { description: 'Waiting on #first' }
    expect(turns([task('first', 'todo', ['leo']), task('held', 'todo', ['ava'], on), task('begun', 'in_progress', ['ava'], { ...on, position: 0 })])[0])
      .toEqual({ who: 'ava', finished: [], doing: [], waiting: ['begun', 'held'], next: [] })
  })
  it('starts with what is most pressing', () => {
    const [turn] = turns([task('later', 'todo', ['ava']), task('high', 'todo', ['ava'], { priority: 'high' }), task('late', 'todo', ['ava'], { due_date: '2026-12-20' })])
    expect(turn.next).toEqual(['late', 'high', 'later'])
  })
})
