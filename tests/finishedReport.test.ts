import { describe, expect, it } from 'vitest'
import { currentFinishedReport, finishedReportCsv, type FinishedEntry } from '../src/lib/finishedWeeks'
import type { Task } from '../src/lib/types'

const at = new Date(2026, 11, 31, 0, 5).toISOString()
const task = (id: string, description: string | null, title = id): Task => ({
  id, title, description, user_id: 'example', status: 'done', priority: 'normal', due_date: null,
  position: 0, created_at: at, updated_at: at, assignee_ids: [], label_ids: [], comment_count: 0,
})
const entry = (task: Task, recorded = true): FinishedEntry => ({ task, at, recorded })

describe('weekly finished CSV', () => {
  it('exports only report cells, with local recorded dates, distinct numeric minutes and blank missing values', () => {
    const report = [
      entry(task('both', 'Private notes\nTakes 2h\nSpent 45m\nWaiting on #hidden', 'Review, "launch"')),
      entry(task('logged', 'Spent 1h 15m', '=example'), false),
      entry(task('estimated', 'Takes 30m')),
      entry(task('neither', '```\nSpent 5h\n```'), false),
    ]
    expect(finishedReportCsv(report)).toBe(
      '\uFEFF"Title","Finished date","Estimated minutes","Logged minutes (task total)"\r\n' +
      '"Review, ""launch""","2026-12-31","120","45"\r\n' +
      '"\'=example","","","75"\r\n' +
      '"estimated","2026-12-31","30",""\r\n' +
      '"neither","","",""\r\n',
    )
  })

  it('keeps an invalid date out of the CSV even if marked recorded', () => {
    expect(finishedReportCsv([{ ...entry(task('invalid', null)), at: 'unknown' }])).toContain('"invalid","","",""\r\n')
  })

  it('keeps the clicked scope and ordering, rejecting rows that changed or no longer match', () => {
    const one = task('First', 'Spent 45m')
    const two = task('Second', null)
    const outside = task('Outside', null)
    const report = [entry(two, false), entry(one)]
    expect(currentFinishedReport(report, [outside, one, two])).toEqual(report)
    expect(currentFinishedReport(report, [one, outside])).toBeNull()
    for (const changed of [
      { ...one, status: 'todo' as const },
      { ...one, updated_at: new Date(2027, 0, 1).toISOString() },
      { ...one, title: 'Changed' },
      { ...one, description: 'Spent 15m' },
    ]) {
      expect(currentFinishedReport(report, [changed, two, outside])).toBeNull()
    }
  })
})
