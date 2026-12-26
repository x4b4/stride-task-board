import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MAX_TEMPLATES, MAX_TEMPLATE_TEXT, parseTemplates, readTemplates, removeTemplate, saveTemplate } from '../src/lib/myTemplates'

let store: Record<string, string> = {}
const storage = (set = (k: string, v: string) => void (store[k] = v)) =>
  vi.stubGlobal('localStorage', { getItem: (k: string) => store[k] ?? null, setItem: set, removeItem: (k: string) => void delete store[k] })
beforeEach(() => {
  store = {}
  storage()
})

describe('saved list templates', () => {
  it('keeps the text exactly, and replaces one with the same name in place', () => {
    const text = 'Pack #home !high in 2 days\n  Chargers\n  Tickets'
    saveTemplate({ name: ' Weekend ', text })
    saveTemplate({ name: 'Release', text: 'Ship it' })
    expect(readTemplates()).toEqual([{ name: 'Weekend', text }, { name: 'Release', text: 'Ship it' }])
    expect(saveTemplate({ name: 'weekend', text: 'Rest' })).toEqual([{ name: 'weekend', text: 'Rest' }, { name: 'Release', text: 'Ship it' }])
    expect(removeTemplate('WEEKEND')).toEqual({ templates: [{ name: 'Release', text: 'Ship it' }], removed: true })
    removeTemplate('Release')
    expect(store).toEqual({})
  })
  it('skips damaged, empty, oversized and repeated entries', () => {
    const good = { name: 'Good', text: 'One' }
    const bad = [null, 7, {}, { name: 'No text' }, { name: ' ', text: 'x' }, { name: 'Empty', text: ' \n' }, { name: 'n'.repeat(31), text: 'x' }, { name: 'Long', text: 'x'.repeat(MAX_TEMPLATE_TEXT + 1) }, { name: 'GOOD', text: 'Two' }]
    expect(parseTemplates(JSON.stringify([good, ...bad]))).toEqual([good])
    for (const raw of [null, '', '{', '{}', '"x"', 'null']) expect(parseTemplates(raw)).toEqual([])
    expect(parseTemplates(JSON.stringify(Array.from({ length: 12 }, (_, i) => ({ name: `T${i}`, text: 'x' }))))).toHaveLength(MAX_TEMPLATES)
  })
  it('does not overwrite or remove a newer version, including when undo restores a name', () => {
    const old = { name: 'Weekend', text: 'Old' }
    const newer = { name: 'Weekend', text: 'Newer' }
    saveTemplate(newer)
    expect(saveTemplate(old, null)).toEqual([newer])
    expect(saveTemplate({ ...old, text: 'Old form' }, old)).toEqual([newer])
    expect(removeTemplate(old.name, old)).toEqual({ templates: [newer], removed: false })
    expect(saveTemplate(old, newer)).toEqual([old])
    expect(removeTemplate(old.name, old)).toEqual({ templates: [], removed: true })
    saveTemplate(newer, null)
    // Undo uses a null expectation: the name is no longer available.
    expect(saveTemplate(old, null)).toEqual([newer])
    expect(readTemplates()).toEqual([newer])
  })
  it('refuses invalid replacement values or an over-capacity restore without changing stored templates', () => {
    const entries = Array.from({ length: MAX_TEMPLATES }, (_, i) => ({ name: `T${i}`, text: 'x' }))
    for (const entry of entries) saveTemplate(entry, null)
    const before = store['stride-list-templates']
    expect(saveTemplate({ name: 'Extra', text: 'x' }, null)).toEqual(entries)
    expect(saveTemplate({ name: 'T1', text: '' }, entries[1])).toEqual(entries)
    expect(store['stride-list-templates']).toBe(before)
  })
  it('does not report a removal when the browser refused to write', () => {
    const entry = { name: 'Weekend', text: 'Old' }
    const other = { name: 'Release', text: 'Keep' }
    saveTemplate(entry)
    saveTemplate(other)
    storage(() => { throw new Error('blocked') })
    expect(removeTemplate(entry.name, entry)).toEqual({ templates: [entry, other], removed: false })
  })
  it('says when nothing was saved', () => {
    storage(() => { throw new Error('full') })
    expect(saveTemplate({ name: 'A', text: 'x' })).toEqual([])
  })
})
