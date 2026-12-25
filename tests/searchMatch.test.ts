import { describe, expect, it } from 'vitest'
import { markParts, matchedLine, searchWords } from '../src/lib/searchMatch'

const marked = (text: string, query: string) => markParts(text, searchWords(query)).map((p) => (p.hit ? `[${p.text}]` : p.text)).join('')
const line = (title: string, description: string | null, query: string) => matchedLine({ title, description }, searchWords(query))

describe('markParts', () => {
  it('marks every word, whatever its case or place', () => {
    expect(marked('Fix drag flicker in Safari, then drag again', ' SAFARI  drag ')).toBe('Fix [drag] flicker in [Safari], then [drag] again')
    expect(marked('Design', 'des design')).toBe('[Design]')
    expect(marked('Nothing here', '')).toBe('Nothing here')
  })

  it('treats punctuation as plain text', () => {
    expect(marked('Cost (a+b)? $5.00 [x] c:\\dir', '(a+b)? $5.00 [x] \\dir')).toBe('Cost [(a+b)?] [$5.00] [[x]] c:[\\dir]')
    expect(marked('v2-beta/1 & 5.00', '. -beta/1')).toBe('v2[-beta/1] & 5[.]00')
  })
})

describe('matchedLine', () => {
  const notes = 'First line.\nAsk Sam about the budget\n\n- [ ] Order cake\n- [x] Book the room for the budget talk\n\nRepeats every week\n\nWaiting on #abc'

  it('is only for words the title lacks', () => {
    expect(line('Party budget', notes, 'budget')).toBeUndefined()
    expect(line('Party', null, 'party')).toBeUndefined()
    expect(line('Party', notes, '')).toBeUndefined()
  })

  it('finds notes and steps, and prefers the line with the most words', () => {
    expect(line('Party', notes, 'budget')).toBe('Ask Sam about the budget')
    expect(line('Party', notes, 'party CAKE')).toBe('Order cake')
    expect(line('Party', notes, 'budget room')).toBe('Book the room for the budget talk')
    expect(line('Party', notes, 'repeats')).toBeUndefined()
  })

  it('starts a long line near the match', () => {
    const long = `${'plenty of words before it '.repeat(6)}and the needle here`
    expect(line('Hay', long, 'needle')).toBe('…it and the needle here')
    expect(line('Hay', `${'x'.repeat(60)}needle`, 'needle')).toBe(`${'x'.repeat(60)}needle`)
  })
})
