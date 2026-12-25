import { linkify, type TextPart } from './linkify'

/** The small part of Markdown people type by habit or bring over from other apps. */
export type Inline =
  | TextPart
  | { kind: 'code'; text: string }
  | { kind: 'strong' | 'em' | 'del'; parts: Inline[] }

export interface List { kind: 'list'; ordered: boolean; start: number; items: { parts: Inline[]; lists: List[] }[] }

export type Block = { kind: 'heading' | 'quote' | 'text'; parts: Inline[] } | { kind: 'code'; text: string } | List

// Tried left to right. A bare address comes before emphasis, so an underscore in it stays.
const INLINE = new RegExp(
  [
    '`([^`\\n]+)`',
    '\\[([^\\[\\]\\n]+)\\]\\((https?:\\/\\/[^\\s()<>]+(?:\\([^\\s()<>]*\\)[^\\s()<>]*)*)(?: "[^"\\n]*")?\\)',
    '(https?:\\/\\/[^\\s<>"]+)',
    '\\*\\*(?=\\S)([^\\n]*?\\S)\\*\\*(?!\\*)',
    '(?<![\\w_])__(?=\\S)([^\\n]*?\\S)__(?![\\w_])',
    '~~(?=\\S)([^\\n]*?\\S)~~',
    '(?<![\\w*])\\*(?![\\s*])([^*\\n]*[^\\s*])\\*(?![\\w*])',
    '(?<![\\w_])_(?![\\s_])([^_\\n]*[^\\s_])_(?![\\w_])',
  ].join('|'),
  'g',
)

/** Addresses hidden behind other words must pass the same checks as bare ones. */
function namedLink(name: string, url: string): TextPart[] {
  const [link, ...rest] = linkify(url)
  if (link?.href !== url || rest.length > 0) return [{ text: `${name} (${url})` }]
  // A name that reads like an address could claim to go somewhere it doesn't.
  return [{ text: /:\/\/|\w\.[a-z]{2,}/i.test(name) ? url : name, href: url }]
}

export function parseInline(text: string): Inline[] {
  const parts: Inline[] = []
  let last = 0
  for (const m of text.matchAll(INLINE)) {
    const [all, code, name, url, bare, strong, strong2, del, em, em2] = m
    if (m.index > last) parts.push({ text: text.slice(last, m.index) })
    last = m.index + all.length
    if (code !== undefined) parts.push({ kind: 'code', text: code })
    else if (name !== undefined) parts.push(...namedLink(name, url))
    else if (bare !== undefined) parts.push(...linkify(bare))
    else {
      const inner = strong ?? strong2 ?? del ?? em ?? em2
      parts.push({ kind: del !== undefined ? 'del' : (strong ?? strong2) !== undefined ? 'strong' : 'em', parts: parseInline(inner) })
    }
  }
  if (last < text.length) parts.push({ text: text.slice(last) })
  return parts
}

const LIST = /^(\s*)(?:[-*+•]|(\d{1,3})[.)])\s+(\S.*)$/
const HEADING = /^#{1,6}\s+(\S.*?)\s*#*$/
const QUOTE = /^>\s?(.*)$/
export const FENCE = /^\s*```/

/** Lists from consecutive bullet lines. A line indented further belongs to the one above it. */
function readLists(lines: string[]): List[] {
  const lists: List[] = []
  const open: { indent: number; lists: List[] }[] = [{ indent: 0, lists }]
  for (const line of lines) {
    const [, space, number, text] = LIST.exec(line)!
    const indent = space.replace(/\t/g, '    ').length
    while (open.length > 1 && indent < open.at(-1)!.indent) open.pop()
    const above = open.at(-1)!.lists.at(-1)?.items.at(-1)
    if (above && indent > open.at(-1)!.indent) open.push({ indent, lists: above.lists })
    else if (!above) open.at(-1)!.indent = indent
    const here = open.at(-1)!.lists
    const ordered = number !== undefined
    if (here.at(-1)?.ordered !== ordered) here.push({ kind: 'list', ordered, start: Number(number ?? 1), items: [] })
    here.at(-1)!.items.push({ parts: parseInline(text), lists: [] })
  }
  return lists
}

export function parseMarkdown(text: string): Block[] {
  const blocks: Block[] = []
  const lines = text.split(/\r\n?|\n/)
  /** The lines from here on that match. */
  const run = (from: number, fits: (line: string) => boolean) => {
    let to = from
    while (to < lines.length && fits(lines[to])) to++
    return lines.slice(from, to)
  }
  const plain = (line: string) => !!line.trim() && ![LIST, HEADING, QUOTE, FENCE].some((r) => r.test(line))

  for (let i = 0; i < lines.length; ) {
    const line = lines[i]
    const heading = HEADING.exec(line)
    let used: string[] = [line]
    if (FENCE.test(line)) {
      const code = run(i + 1, (l) => !FENCE.test(l))
      blocks.push({ kind: 'code', text: code.join('\n') })
      used = [line, ...code, '```']
    } else if (heading) blocks.push({ kind: 'heading', parts: parseInline(heading[1]) })
    else if (LIST.test(line)) blocks.push(...readLists((used = run(i, (l) => LIST.test(l)))))
    else if (QUOTE.test(line)) {
      used = run(i, (l) => QUOTE.test(l))
      blocks.push({ kind: 'quote', parts: parseInline(used.map((l) => QUOTE.exec(l)![1]).join('\n')) })
    } else if (line.trim()) blocks.push({ kind: 'text', parts: parseInline((used = run(i, plain)).join('\n')) })
    i += used.length
  }
  return blocks
}

/** Whether there's more to show than plain words and bare addresses. */
export const hasFormatting = (blocks: Block[]) =>
  blocks.some((b) => b.kind !== 'text' || b.parts.some((p) => 'kind' in p || (p.href && p.href !== p.text)))
