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
    expect(removeTemplate('WEEKEND')).toEqual([{ name: 'Release', text: 'Ship it' }])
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
  it('says when nothing was saved', () => {
    storage(() => { throw new Error('full') })
    expect(saveTemplate({ name: 'A', text: 'x' })).toEqual([])
  })
})
