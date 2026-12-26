import { describe, expect, it } from 'vitest'
import { datesInOrder, dueBefore } from '../src/lib/dateOrder'
import type { Status, Task } from '../src/lib/types'
import { withWaiting } from '../src/lib/waiting'

const task = (id: string, due: string | null, on: string[] = [], status: Status = 'todo') =>
  ({ id, title: id, description: withWaiting(null, on), status, due_date: due && `2026-06-${due}` }) as unknown as Task
const order = (...args: Parameters<typeof datesInOrder>) => Object.fromEntries([...datesInOrder(...args)].map(([id, d]) => [id, d.slice(-2)]))

describe('a task due before what it waits on', () => {
  it('names the last one, and allows the same day', () => {
    const on = [task('a', '10'), task('b', '12'), task('c', null)]
    expect(dueBefore(task('x', '09'), on)?.id).toBe('b')
    expect(dueBefore(task('x', '12'), on)).toBeUndefined()
    expect(dueBefore(task('x', null), on)).toBeUndefined()
    expect(dueBefore(task('x', '09'))).toBeUndefined()
  })
})

describe('putting dates in order', () => {
  it('moves the task, and pushes only what is in the way', () => {
    const tasks = [task('a', '10'), task('b', '08', ['a']), task('c', '09', ['b']), task('d', '20', ['b']), task('e', '01')]
    expect(order('b', tasks)).toEqual({ b: '10', c: '11' })
  })
  it('respects other dated prerequisites when pushing a task later', () => {
    const tasks = [
      task('a', '18'), task('b', '15', ['a']), task('other', '24'),
      task('c', '17', ['b', 'other', 'finished', 'undated']), task('d', '23', ['c']),
      task('finished', '30', [], 'done'), task('undated', null),
      task('unrelated', '02', ['other']), task('already-later', '22', ['b', 'other']),
    ]
    expect(order('b', tasks)).toEqual({ b: '18', c: '24', d: '26' })
  })
  it('rechecks all prerequisites when another path moves one later', () => {
    const tasks = [
      task('a', '10'), task('b', '05', ['a']), task('c', '07', ['a']),
      task('d', '08', ['b', 'c']), task('e', '09', ['d']),
    ]
    expect(order('a', tasks, '2026-06-01')).toEqual({ b: '14', c: '16', d: '17', e: '18' })
  })
  it('keeps the gap when a task has just been moved', () => {
    const tasks = [task('a', '10'), task('b', '08', ['a']), task('c', '09', ['b']), task('d', null, ['a'])]
    expect(order('a', tasks, '2026-06-05')).toEqual({ b: '13', c: '14' })
    expect(order('a', tasks)).toEqual({ b: '10', c: '10' })
    expect(order('a', tasks, null)).toEqual({ b: '10', c: '10' })
  })
  it('leaves finished and undated tasks alone', () => {
    expect(order('a', [task('a', '10'), task('b', '01', ['a'], 'done'), task('c', null, ['a'])])).toEqual({})
    expect(order('a', [task('a', null), task('b', '01', ['a'])])).toEqual({})
    expect(order('gone', [])).toEqual({})
  })
  it('stops when tasks wait on each other', () => {
    expect(order('a', [task('a', '10', ['c']), task('b', '02', ['a']), task('c', '03', ['b'])], '2026-06-01')).toEqual({ a: '12', b: '12', c: '12' })
  })
})
