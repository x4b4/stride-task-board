import { describe, expect, it } from 'vitest'
import { joinNames, splitNames } from '../src/lib/nameList'

describe('names in a spreadsheet cell', () => {
  it('keeps ordinary names readable and accepts legacy separators', () => {
    expect(joinNames(['Ava Chen', 'Bug'])).toBe('Ava Chen; Bug')
    expect(splitNames(' Ava Chen, Bug ; Design|Research ').map(n => n.name)).toEqual(['Ava Chen', 'Bug', 'Design', 'Research'])
    expect(splitNames(' , ; | ')).toEqual([])
  })

  it('round trips punctuation, quotes, semicolons, pipes and non-Latin text', () => {
    const names = ['Smith, Jane', 'Sales; EU', 'R&D | QA', 'Say "hi"', '研究, 開発']
    const joined = joinNames(names)
    expect(joined).toBe('"Smith, Jane"; "Sales; EU"; "R&D | QA"; "Say ""hi"""; "研究, 開発"')
    expect(splitNames(joined)).toEqual(names.map(name => ({ name, exact: true })))
  })

  it('keeps a literal apostrophe even if it looks like spreadsheet formula escaping', () => {
    expect(splitNames(joinNames(["'@me"]))).toEqual([{ name: "'@me", exact: true }])
  })

  it('preserves literal quotes in old unquoted names, empty entries and malformed quoted text', () => {
    expect(splitNames('Say "hi"; Bug; "not closed').map(n => n.name)).toEqual(['Say "hi"', 'Bug', '"not closed'])
    expect(splitNames('""; "A, B" ; "Say ""hi""" , Other').map(n => n.name)).toEqual(['A, B', 'Say "hi"', 'Other'])
  })
})
