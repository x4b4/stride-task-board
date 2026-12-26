import { describe, expect, it } from 'vitest'
import { finishedFilter, suggestFilters, withFilter } from '../src/lib/searchFilters'
import { EMPTY_FILTERS, UNASSIGNED, type Label, type TeamMember } from '../src/lib/types'

const people = {
  members: [{ id: 'm1', name: 'Mia Lopez' }, { id: 'm2', name: 'Lee Park' }] as TeamMember[],
  labels: [{ id: 'l1', name: 'Bug' }, { id: 'l2', name: 'Quick win' }] as Label[],
}
const names = (text: string) => suggestFilters(text, people).options.map((o) => o.name)

describe('filters offered while searching', () => {
  it('finds people, labels and other filters by any word in their name', () => {
    expect(names('mia')).toEqual(['Mia Lopez'])
    expect(names('login LOP')).toEqual(['Mia Lopez'])
    expect(names('due')).toEqual(['Due soon', 'No due date'])
    expect(names('win')).toEqual(['Quick win'])
    expect(names('hig')).toEqual(['High'])
  })

  it('leaves ordinary searches alone', () => {
    for (const text of ['', 'mi', 'mia ', 'debug', 'reorder labels', '(', '\\', '#404', '@zoe', 'a@mia', '~2h']) expect(names(text)).toEqual([])
  })

  it('takes a whole name, and keeps the words before it', () => {
    expect(suggestFilters('login to do', people)).toMatchObject({ options: [{ id: 'todo' }], rest: 'login ', marked: false })
    expect(suggestFilters('fix @mi', people)).toMatchObject({ options: [{ id: 'm1' }], rest: 'fix ', marked: true })
  })

  it('lists every choice for a mark on its own', () => {
    expect(names('@')).toEqual(['Mia Lopez', 'Lee Park', 'Nobody'])
    expect(names('fix #')).toEqual(['Bug', 'Quick win', 'No label'])
    expect(names('!')).toEqual(['High', 'Normal', 'Low'])
    expect(names('#quickw')).toEqual(['Quick win'])
  })

  it('takes a finished mark only when it means one filter', () => {
    expect(finishedFilter('fix @mia ', people)).toMatchObject({ facet: 'memberIds', id: 'm1', rest: 'fix ' })
    expect(finishedFilter('@nobody ', people)).toMatchObject({ id: UNASSIGNED, rest: '' })
    for (const text of ['@mia', 'mia ', '@zoe ', '# ']) expect(finishedFilter(text, people)).toBeUndefined()
    const two = { ...people, members: [...people.members, { id: 'm3', name: 'Mia Chen' } as TeamMember] }
    expect(finishedFilter('@mia ', two)).toBeUndefined()
  })

  it('adds a filter once and keeps the others', () => {
    const filters = { ...EMPTY_FILTERS, search: 'fix mia', memberIds: ['m2'] }
    const next = withFilter(filters, { facet: 'memberIds', id: 'm1' }, 'fix ')
    expect(next).toMatchObject({ search: 'fix', memberIds: ['m2', 'm1'] })
    expect(withFilter(next, { facet: 'memberIds', id: 'm1' }, '').memberIds).toEqual(['m2', 'm1'])
  })
})
