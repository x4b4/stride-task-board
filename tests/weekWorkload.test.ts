import { describe, expect, it } from 'vitest'
import { openWorkload } from '../src/lib/estimate'
import type { Task } from '../src/lib/types'

type Work = Pick<Task, 'status' | 'description'>
const task = (status: Task['status'], description: string | null): Work => ({ status, description })

describe('open task workload', () => {
  it('adds only unfinished estimates and counts missing work separately', () => {
    expect(openWorkload([
      task('todo', 'Notes\n\nTakes 1h 30m'),
      task('in_progress', 'Takes 45m\n\n- [ ] Check'),
      task('in_review', 'Review the evidence'),
      task('todo', null),
      task('done', 'Takes 8h'),
      task('done', null),
    ])).toEqual({ minutes: 135, estimated: 2, unestimated: 2 })
  })

  it('distinguishes an empty day from unfinished work with no estimates', () => {
    expect(openWorkload([])).toEqual({ minutes: 0, estimated: 0, unestimated: 0 })
    expect(openWorkload([task('done', 'Takes 30m')])).toEqual({ minutes: 0, estimated: 0, unestimated: 0 })
    expect(openWorkload([task('todo', 'Takes 2h at most')])).toEqual({ minutes: 0, estimated: 0, unestimated: 1 })
  })

  it('keeps minute precision and does not count a completed task as remaining work', () => {
    expect(openWorkload([task('todo', 'Takes 1m'), task('in_review', 'Takes 59m'), task('done', 'Takes 1h')]))
      .toEqual({ minutes: 60, estimated: 2, unestimated: 0 })
  })
})
