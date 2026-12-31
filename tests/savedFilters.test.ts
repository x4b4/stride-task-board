import { afterEach, describe, expect, it, vi } from 'vitest'
import { addSavedFilter, parseSavedFilters, readSavedFilters, removeSavedFilter, sameFilters, sameSavedFilter, savedFilterAvailable, writeSavedFilters } from '../src/lib/savedFilters'
import { EMPTY_FILTERS, UNLABELLED } from '../src/lib/types'

describe('saved filters', () => {
  it('keeps logged time presets distinct and migrates older filters', () => {
    const { logged: _missing, ...old } = {...EMPTY_FILTERS, search: 'plan'}
    const read = (filters: object) => parseSavedFilters(JSON.stringify([{name:'A',filters}]))[0]?.filters
    expect(read(old)).toEqual({...EMPTY_FILTERS,search:'plan'})
    expect(read({...EMPTY_FILTERS,logged:['logged','logged']})).toEqual({...EMPTY_FILTERS,logged:['logged']})
    expect(read({...EMPTY_FILTERS,logged:['bad']})).toBeUndefined()
    expect(sameFilters({...EMPTY_FILTERS,logged:['logged']},EMPTY_FILTERS)).toBe(false)
  })
  it('round trips a named combination without losing search or facets', () => {
    const entry = { name: 'This week', filters: { ...EMPTY_FILTERS, search: 'release', statuses: ['todo'], availability: ['ready'], due: ['soon'], priorities: ['high'], labelIds: ['bug'], memberIds: ['mia'] } }
    expect(parseSavedFilters(JSON.stringify([entry]))).toEqual([entry])
  })
  it('keeps older presets, validates availability, and saves the new choice', () => {
    const { availability: _missing, ...legacy } = EMPTY_FILTERS
    expect(parseSavedFilters(JSON.stringify([{ name: 'Old', filters: { ...legacy, statuses: ['todo'] } }]))).toEqual([
      { name: 'Old', filters: { ...EMPTY_FILTERS, statuses: ['todo'] } },
    ])
    expect(parseSavedFilters(JSON.stringify([{ name: 'Waiting', filters: { ...EMPTY_FILTERS, availability: ['waiting', 'waiting'] } }]))).toEqual([
      { name: 'Waiting', filters: { ...EMPTY_FILTERS, availability: ['waiting'] } },
    ])
    expect(parseSavedFilters(JSON.stringify([{ name: 'Bad', filters: { ...EMPTY_FILTERS, availability: ['blocked'] } }]))).toEqual([])
    expect(sameFilters({ ...EMPTY_FILTERS, availability: ['ready'] }, { ...EMPTY_FILTERS, availability: ['waiting'] })).toBe(false)
  })
  it('round trips checklist choices, keeps legacy presets and rejects malformed choices', () => {
    const { checklist: _missing, ...legacy } = EMPTY_FILTERS
    expect(parseSavedFilters(JSON.stringify([{ name: 'Old', filters: { ...legacy, search: 'review' } }]))).toEqual([
      { name: 'Old', filters: { ...EMPTY_FILTERS, search: 'review' } },
    ])
    const entry = { name: 'Steps', filters: { ...EMPTY_FILTERS, checklist: ['open', 'none'] } }
    expect(parseSavedFilters(JSON.stringify([entry]))).toEqual([entry])
    expect(parseSavedFilters(JSON.stringify([{ name: 'Steps', filters: { ...entry.filters, checklist: ['open', 'open'] } }]))).toEqual([
      { name: 'Steps', filters: { ...EMPTY_FILTERS, checklist: ['open'] } },
    ])
    expect(parseSavedFilters(JSON.stringify([{ name: 'Bad', filters: { ...EMPTY_FILTERS, statuses: ['todo'], checklist: ['wrong'] } }]))).toEqual([])
    expect(parseSavedFilters(JSON.stringify([{ name: 'Bad', filters: { ...EMPTY_FILTERS, search: 'review', checklist: null } }]))).toEqual([])
    expect(sameFilters({ ...EMPTY_FILTERS, checklist: ['open', 'none'] }, { ...EMPTY_FILTERS, checklist: ['none', 'open'] })).toBe(true)
    expect(sameFilters({ ...EMPTY_FILTERS, checklist: ['open'] }, { ...EMPTY_FILTERS, checklist: ['complete'] })).toBe(false)
  })
  it('retains the new date filters in saved combinations', () => {
    const entry = { name: 'Plan ahead', filters: { ...EMPTY_FILTERS, due: ['today', 'week'] } }
    expect(parseSavedFilters(JSON.stringify([entry]))).toEqual([entry])
  })
  it('skips malformed or empty presets, strips duplicate facet values and names, and caps the list', () => {
    const valid = (name: string) => ({ name, filters: { ...EMPTY_FILTERS, statuses: ['todo', 'todo'] } })
    expect(parseSavedFilters('bad json')).toEqual([])
    const entries = [null, { name: 'Bad', filters: { ...EMPTY_FILTERS, due: ['yesterday'] } }, { name: 'Empty', filters: EMPTY_FILTERS }, valid(' Focus '), valid('focus'), ...Array.from({ length: 12 }, (_, i) => valid('Name ' + i))]
    const result = parseSavedFilters(JSON.stringify(entries))
    expect(result).toHaveLength(8)
    expect(result[0]).toEqual({ name: 'Focus', filters: { ...EMPTY_FILTERS, statuses: ['todo'] } })
  })
  it('does not silently broaden a saved filter when a person or label is missing', () => {
    const filters = { ...EMPTY_FILTERS, memberIds: ['mia', 'unassigned'], labelIds: ['bug'] }
    expect(savedFilterAvailable(filters, ['mia'], ['bug'])).toBe(true)
    expect(savedFilterAvailable(filters, [], ['bug'])).toBe(false)
    expect(savedFilterAvailable(filters, ['mia'], [])).toBe(false)
    expect(savedFilterAvailable({ ...EMPTY_FILTERS, memberIds: ['unassigned'] }, [], [])).toBe(true)
  })
  it('keeps no-label presets available without actual labels, but requires other selected labels', () => {
    const entry = { name: 'Triage', filters: { ...EMPTY_FILTERS, labelIds: [UNLABELLED] } }
    expect(parseSavedFilters(JSON.stringify([entry]))).toEqual([entry])
    expect(savedFilterAvailable(entry.filters, [], [])).toBe(true)
    expect(savedFilterAvailable({ ...entry.filters, labelIds: [UNLABELLED, 'bug'] }, [], [])).toBe(false)
    expect(savedFilterAvailable({ ...entry.filters, labelIds: [UNLABELLED, 'bug'] }, [], ['bug'])).toBe(true)
  })
  it('compares selected values regardless of order without ignoring search', () => {
    const one = { ...EMPTY_FILTERS, labelIds: ['bug', 'feature'] }
    expect(sameFilters(one, { ...one, labelIds: ['feature', 'bug'] })).toBe(true)
    expect(sameFilters(one, { ...one, search: 'different' })).toBe(false)
  })
})


describe('editing saved filters against current storage', () => {
  const entry = (name: string, search: string) => ({ name, filters: { ...EMPTY_FILTERS, search } })
  function storage() {
    const values = new Map<string, string>()
    let refused = false
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { if (refused) throw Error('Full'); values.set(key, value) },
      removeItem: (key: string) => { if (refused) throw Error('Full'); values.delete(key) },
    })
    return { refuse: () => { refused = true } }
  }
  afterEach(() => vi.unstubAllGlobals())

  it('adds without overwriting a newer list, a case-insensitive name or another workspace', () => {
    storage()
    const old = entry('Old', 'a'), newer = entry('Newer', 'b'), draft = entry('Draft', 'c')
    writeSavedFilters('workspace', [old, newer])
    writeSavedFilters('other', [old])
    expect(addSavedFilter('workspace', draft)).toEqual({ saved: [old, newer, draft], added: true })
    expect(addSavedFilter('workspace', entry(' NEWER ', 'wrong'))).toEqual({ saved: [old, newer, draft], added: false })
    expect(readSavedFilters('other')).toEqual([old])
    const full = Array.from({ length: 8 }, (_, i) => entry('Preset ' + i, 'a'))
    writeSavedFilters('workspace', full)
    expect(addSavedFilter('workspace', draft)).toEqual({ saved: full, added: false })
  })

  it('removes only the version that was visible, without losing a newer preset', () => {
    storage()
    const old = entry('Filter', 'old'), newer = entry('Filter', 'new'), other = entry('Other', 'other')
    writeSavedFilters('workspace', [newer, other])
    expect(sameSavedFilter(newer, old)).toBe(false)
    expect(removeSavedFilter('workspace', old)).toEqual({ saved: [newer, other], removed: false })
    expect(removeSavedFilter('workspace', newer)).toEqual({ saved: [other], removed: true })
    expect(removeSavedFilter('workspace', newer)).toEqual({ saved: [other], removed: false })
  })

  it('never claims a refused save or deletion succeeded', () => {
    const { refuse } = storage()
    const existing = entry('Existing', 'a')
    writeSavedFilters('workspace', [existing])
    refuse()
    expect(addSavedFilter('workspace', entry('New', 'b'))).toEqual({ saved: [existing], added: false })
    expect(removeSavedFilter('workspace', existing)).toEqual({ saved: [existing], removed: false })
  })
})
