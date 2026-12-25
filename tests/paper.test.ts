import { describe, expect, it } from 'vitest'
import { paperDate, paperSections } from '../src/lib/paper'
import type { Status, Task } from '../src/lib/types'

const task = (id: string, status: Status, position: number) => ({ id, status, position }) as Task
const tasks = [task('b', 'todo', 2), task('d', 'done', 1), task('a', 'todo', 1), task('r', 'in_review', 1)]
const shown = (statuses: Status[]) => paperSections(tasks, { statuses }).map((s) => [s.status, s.tasks.map((t) => t.id).join('')])

describe('printed board', () => {
  it('keeps board order, and leaves out empty columns and finished tasks', () => {
    expect(shown([])).toEqual([['todo', 'ab'], ['in_review', 'r']])
    expect(tasks[0].id).toBe('b') // The board's own list isn't reordered.
  })
  it('prints finished tasks when the filter asks for them', () => {
    expect(shown(['done'])).toContainEqual(['done', 'd'])
  })
  it('names the day, with the year only when it differs', () => {
    const now = new Date(2026, 11, 24)
    expect(paperDate('2026-12-25', now)).toBe('Fri, Dec 25')
    expect(paperDate('2027-01-02', now)).toBe('Sat, Jan 2, 2027')
  })
})
