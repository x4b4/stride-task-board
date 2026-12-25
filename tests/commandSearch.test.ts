import { describe, expect, it } from 'vitest'
import { rankTaskMatches, searchCommandTasks } from '../src/lib/commandSearch'
import { matchesTaskSearch } from '../src/lib/taskSearch'

const task = (title: string, description: string | null = null) => ({ title, description })

describe('command task search', () => {
  it('ranks exact, prefix, phrase, title-word and description matches', () => {
    const desc = task('Release plan', 'Fix the checkout flow')
    const words = task('Checkout flow: fix issues')
    const phrase = task('Urgent: fix checkout flow')
    const prefix = task('Fix checkout today')
    const exact = task('Fix checkout')
    const tasks = [desc, words, phrase, prefix, exact]
    expect(searchCommandTasks(tasks, '  FIX   checkout ')).toEqual([exact, prefix, phrase, words, desc])
    expect(tasks).toEqual([desc, words, phrase, prefix, exact])
  })

  it('matches words across title and description, including unchecked and completed checklist items', () => {
    const target = task('Launch plan', 'Review copy\n\n- [ ] Call printer\n- [x] Check invoice')
    const other = task('Launch plan', 'Call supplier')
    expect(searchCommandTasks([other, target], 'launch printer')).toEqual([target])
    expect(searchCommandTasks([target], 'CHECK invoice')).toEqual([target])
    expect(searchCommandTasks([target], 'launch unknown')).toEqual([])
  })

  it('shares multi-word matching with the full board without exposing dependency ids', () => {
    const target = task('Launch plan', 'Review copy\n- [x] Check invoice\nWaiting on #hidden-id')
    const matching = ' invoice    LAUNCH copy '
    expect(matchesTaskSearch(target, matching)).toBe(true)
    expect(searchCommandTasks([target], matching)).toEqual([target])
    expect(matchesTaskSearch(target, 'launch missing')).toBe(false)
    expect(matchesTaskSearch(target, 'launch #hidden-id')).toBe(false)
    expect(matchesTaskSearch(target, '  ')).toBe(true)
    expect(matchesTaskSearch(task('A title'), 'title')).toBe(true)
  })

  it('keeps equal matches stable and does not inflate queryless results', () => {
    const tasks = Array.from({ length: 25 }, (_, i) => task('Project ' + i))
    expect(searchCommandTasks(tasks, '  ')).toEqual(tasks.slice(0, 5))
    expect(searchCommandTasks(tasks, 'project')).toEqual(tasks.slice(0, 20))
    expect(searchCommandTasks([task('unrelated')], 'none')).toEqual([])
  })

  it('lets a full task picker search every supplied choice without command-menu limits', () => {
    const lower = Array.from({ length: 25 }, (_, i) => task('Project ' + i, 'Review the release notes'))
    const best = task('Release notes')
    const choices = [...lower, best]
    expect(rankTaskMatches(choices, '')).toEqual(choices)
    expect(rankTaskMatches(choices, 'notes release')).toEqual([best, ...lower])
    expect(rankTaskMatches([task('Blocked', 'Waiting on #hidden-id')], 'hidden-id')).toEqual([])
    expect(rankTaskMatches([task('Release plan', '- [ ] Call printer')], 'printer release')).toHaveLength(1)
    expect(searchCommandTasks(choices, 'notes release')).toEqual([best, ...lower.slice(0, 19)])
  })

  it('applies the result limit after ranking, not before', () => {
    const lower = Array.from({ length: 30 }, (_, i) => task('Project ' + i, 'Important release'))
    const best = task('Important release')
    const found = searchCommandTasks([...lower, best], 'important release')
    expect(found).toHaveLength(20)
    expect(found[0]).toBe(best)
    expect(found.slice(1)).toEqual(lower.slice(0, 19))
  })
})
