import { describe, expect, it } from 'vitest'
import { linkHash, readListFile, toList } from '../src/lib/listFile'

const trello = (n: number) => JSON.stringify({ lists: [{ id: 'l', name: 'Doing' }], cards: Array.from({ length: n }, (_, i) => ({ id: String(i), idList: 'l', name: `Card ${i}` })) })

describe('listFile', () => {
  it('turns a Trello board into rows and leaves other text alone', () => {
    expect(toList('- One\n- Two')).toEqual({ text: '- One\n- Two', cards: 0 })
    expect(toList(trello(2)).text).toContain('Card 1')
    expect(toList(trello(2)).cards).toBe(0)
    expect(toList(trello(130)).cards).toBe(130)
  })
  it('reads lists and says why other files can’t be used', async () => {
    expect(await readListFile(new File(['Title,Status\nA,Done'], 'a.CSV'))).toEqual({ text: 'Title,Status\nA,Done' })
    expect(await readListFile(new File(['- A'], 'notes.md'))).toEqual({ text: '- A' })
    expect(await readListFile(new File(['x'], 'photo.png'))).toEqual({ error: 'Use a Trello, CSV or text file.' })
    expect(await readListFile(new File([' '], 'a.txt'))).toEqual({ error: 'That file couldn’t be read.' })
    expect(await readListFile(new File(['{}'], 'a.json'))).toEqual({ error: 'That isn’t a Trello board.' })
    expect(await readListFile(new File(['x'.repeat(1_000_001)], 'a.txt'))).toEqual({ error: 'That file is too big. The limit is 1 MB.' })
  })
  it('finds shared tasks only in a link on its own', () => {
    expect(linkHash(' https://example.com/stride/#add=abc\n')).toBe('#add=abc')
    expect(linkHash('See https://example.com/#add=abc')).toBe('')
    expect(linkHash('#add=abc')).toBe('')
    expect(linkHash('https://')).toBe('')
  })
})
