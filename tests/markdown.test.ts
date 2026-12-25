import { describe, expect, it } from 'vitest'
import { hasFormatting, parseInline, parseMarkdown, type Inline } from '../src/lib/markdown'

const words = (parts: Inline[]): string => parts.map((p) => ('parts' in p ? words(p.parts) : p.text)).join('')
const formatted = (text: string) => hasFormatting(parseMarkdown(text))

describe('formatted notes', () => {
  it('reads headings, lists, quotes and code', () => {
    expect(parseMarkdown('# Goal\nShip it\n\n> Soon\n```\n**raw**\n```').map((b) => b.kind)).toEqual(['heading', 'text', 'quote', 'code'])
    expect(parseMarkdown('```\n**raw**\n- not a list\n```')).toEqual([{ kind: 'code', text: '**raw**\n- not a list' }])
    expect(parseMarkdown('Before\n- One\n- Two\nAfter').map((b) => b.kind)).toEqual(['text', 'list', 'text'])
  })

  it('nests lists by their indent and keeps the first number', () => {
    const [list, ...rest] = parseMarkdown('3. Three\n   - Inside\n     - Deeper\n4. Four')
    expect(rest).toEqual([])
    expect(list).toMatchObject({
      ordered: true, start: 3,
      items: [
        { parts: [{ text: 'Three' }], lists: [{ ordered: false, items: [{ parts: [{ text: 'Inside' }], lists: [{ items: [{ parts: [{ text: 'Deeper' }] }] }] }] }] },
        { parts: [{ text: 'Four' }], lists: [] },
      ],
    })
    // Every line survives an untidy indent.
    expect(parseMarkdown('    - a\n  - b\n      - c\n- d')).toHaveLength(1)
    expect(JSON.stringify(parseMarkdown('    - a\n  - b\n      - c\n- d')).match(/"text"/g)).toHaveLength(4)
  })

  it('reads emphasis, code and links in a line', () => {
    expect(parseInline('a **b *c*** `**d**` ~~e~~ __f__ _g_')).toEqual([
      { text: 'a ' }, { kind: 'strong', parts: [{ text: 'b ' }, { kind: 'em', parts: [{ text: 'c' }] }] },
      { text: ' ' }, { kind: 'code', text: '**d**' }, { text: ' ' }, { kind: 'del', parts: [{ text: 'e' }] },
      { text: ' ' }, { kind: 'strong', parts: [{ text: 'f' }] }, { text: ' ' }, { kind: 'em', parts: [{ text: 'g' }] },
    ])
    expect(parseInline('[the brief](https://example.com/a_(b)_c)')).toEqual([{ text: 'the brief', href: 'https://example.com/a_(b)_c' }])
    expect(parseInline('**see https://example.com/a_b_c**')).toEqual([{ kind: 'strong', parts: [{ text: 'see ' }, { text: 'https://example.com/a_b_c', href: 'https://example.com/a_b_c' }] }])
  })

  it('leaves ordinary writing alone', () => {
    for (const text of ['2 * 3 * 4', 'my_file_name.txt', '5*4*3', 'Call Sam', '#bug and #2', '-5 degrees', 'a ** b ** c', 'See https://example.com/a_b_c now', 'Line one\nLine two', '']) {
      expect(formatted(text), text).toBe(false)
      expect(words(parseMarkdown(text).flatMap((b) => ('parts' in b ? b.parts : [])))).toBe(text)
    }
    for (const text of ['**Now**', '- One', '1) One', '`npm test`', '[a](https://example.com)']) expect(formatted(text), text).toBe(true)
  })

  it('never hides where a link goes', () => {
    expect(parseInline('[www.bank.com](https://example.com/x)')).toEqual([{ text: 'https://example.com/x', href: 'https://example.com/x' }])
    for (const url of ['https://bank.com@example.com', 'https:///example.com', 'https://a.com\\@b.com']) {
      expect(parseInline(`[Log in](${url})`).some((p) => 'href' in p && p.href), url).toBeFalsy()
    }
    expect(parseInline('[x](javascript:alert(1))')).toEqual([{ text: '[x](javascript:alert(1))' }])
  })

  it('stays quick on the longest awkward note', () => {
    const start = performance.now()
    for (const bit of ['**a ', '*a', '[', '[a](', '_a ', '`', '~~a ', '> ', '  - a\n', 'https://a.co/(']) parseMarkdown(bit.repeat(5000 / bit.length))
    expect(performance.now() - start).toBeLessThan(1500)
  })
})
