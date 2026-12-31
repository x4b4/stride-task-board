import { describe, expect, it } from 'vitest'
import { finishedFilter, suggestFilters, withFilter } from '../src/lib/searchFilters'
import { EMPTY_FILTERS, UNASSIGNED, type Label, type TeamMember } from '../src/lib/types'

const people = {
  members: [{ id: 'm1', name: 'Mia Lopez' }, { id: 'm2', name: 'Lee Park' }] as TeamMember[],
  labels: [{ id: 'l1', name: 'Bug' }, { id: 'l2', name: 'Quick win' }] as Label[],
}
const names = (text: string) => suggestFilters(text, people).options.map((o) => o.name)

describe('filters offered while searching', () => {
  it('can find the logged-time choices by searching for the full label', () => {
    const people = {members: [],labels: []}
    const options = suggestFilters('has logged time',people).options
    expect(options).toContainEqual({facet:'logged',id:'logged',name:'Has logged time',group:'Logged time'})
    expect(withFilter(EMPTY_FILTERS,options[0],'')).toMatchObject({logged:['logged']})
  })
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

  it('offers the existing checklist and time filters with their whole labels', () => {
    const examples = [
      ['open steps', 'checklist', 'open', 'Checklist'],
      ['all checked', 'checklist', 'complete', 'Checklist'],
      ['no checklist', 'checklist', 'none', 'Checklist'],
      ['30 minutes or less', 'time', 'short', 'Time needed'],
      ['30 minutes to 2 hours', 'time', 'medium', 'Time needed'],
      ['over 2 hours', 'time', 'long', 'Time needed'],
      ['no time set', 'time', 'none', 'Time needed'],
    ]
    for (const [label, facet, id, group] of examples) {
      const text = 'fix ' + label
      expect(suggestFilters(text, people), text).toMatchObject({
        options: [{ facet, id, group }], rest: 'fix ', marked: false,
      })
      expect(finishedFilter(text + ' ', people)).toBeUndefined()
    }
    expect(suggestFilters('fix 30 minutes to 2 hou', people)).toMatchObject({
      options: [{ facet: 'time', id: 'medium' }], rest: 'fix ', marked: false,
    })
    expect(names('#"no checklist"')).toEqual([])
    expect(names('login @"no checklist"')).toEqual([])
  })

  it('keeps checklist and time filters independent of one another', () => {
    const first = withFilter({ ...EMPTY_FILTERS, search: 'fix', priorities: ['high'] }, { facet: 'checklist', id: 'none' }, 'fix ')
    const both = withFilter(first, { facet: 'time', id: 'none' }, 'fix ')
    expect(both).toMatchObject({ search: 'fix', priorities: ['high'], checklist: ['none'], time: ['none'] })
    expect(withFilter(both, { facet: 'time', id: 'none' }, 'fix ').time).toEqual(['none'])
  })

  it('adds a filter once and keeps the others', () => {
    const filters = { ...EMPTY_FILTERS, search: 'fix mia', memberIds: ['m2'] }
    const next = withFilter(filters, { facet: 'memberIds', id: 'm1' }, 'fix ')
    expect(next).toMatchObject({ search: 'fix', memberIds: ['m2', 'm1'] })
    expect(withFilter(next, { facet: 'memberIds', id: 'm1' }, '').memberIds).toEqual(['m2', 'm1'])
  })
})

describe('quoted filters', () => {
  const exact = {
    members: [...people.members,
      { id: 'm3', name: 'Smith, Jane' }, { id: 'm4', name: 'Smith, Janet' },
      { id: 'm5', name: 'Jane "JJ" Smith' }, { id: 'm6', name: 'C++ Group' },
    ] as TeamMember[],
    labels: [...people.labels, { id: 'l3', name: 'QA; Review' }, { id: 'l4', name: 'QA; Reviewer' }] as Label[],
  }
  it('offers only an exact match, strips the whole directive, and keeps preceding words', () => {
    expect(suggestFilters('fix @"Smith, Jane"', exact)).toMatchObject({ options: [{ id: 'm3' }], rest: 'fix ', marked: true })
    expect(suggestFilters('fix #“QA; Review”', exact)).toMatchObject({ options: [{ id: 'l3' }], rest: 'fix ', marked: true })
    expect(suggestFilters('@"smith, JANE"', exact).options.map(o => o.id)).toEqual(['m3'])
    expect(suggestFilters('@"C++ Group"', exact).options.map(o => o.id)).toEqual(['m6'])
    expect(finishedFilter('fix #“QA; Review”  ', exact)).toMatchObject({ id: 'l3', rest: 'fix ' })
    expect(finishedFilter('@"Jane ""JJ"" Smith" ', exact)).toMatchObject({ id: 'm5', rest: '' })
    expect(finishedFilter('@"Jane \\"JJ\\" Smith" ', exact)).toMatchObject({ id: 'm5', rest: '' })
  })
  it('never interprets marks hidden in unknown or incomplete quoted text', () => {
    for (const text of ['@"Smith, Jan"', '#"QA; Rev"', '@"Unknown #bug', '@"Smith, Jane"x', '@"Unknown !high ', '#“Unknown @mia ', '@"Unknown #bug"']) {
      expect(suggestFilters(text, exact), text).toEqual({ options: [], rest: text, marked: false })
      expect(finishedFilter(text.trimEnd() + ' ', exact), text).toBeUndefined()
    }
    expect(finishedFilter('@"Smith, Jane" #bug ', exact)).toMatchObject({ id: 'l1', rest: '@"Smith, Jane" ' })
    expect(suggestFilters('"ordinary words" mia', exact)).toMatchObject({ options: [{ id:'m1' }], rest: '"ordinary words" ', marked: false })
  })
  it('does not guess when two exact names differ only by case or normalization', () => {
    const two = { ...exact, members: [...exact.members, { id: 'same', name: 'SMITH, JANE' } as TeamMember] }
    expect(suggestFilters('@"Smith, Jane"', two).options).toEqual([])
    expect(finishedFilter('@"Smith, Jane" ', two)).toBeUndefined()
  })
})
