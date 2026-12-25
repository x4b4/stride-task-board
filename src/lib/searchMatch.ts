import { parseDescription } from './checklist'
import { matchesWords, normalizeSearch, type SearchTask } from './taskSearch'

/** What was typed, as separate words. Empty when nothing was. */
export const searchWords = (query: string): string[] => [...new Set(normalizeSearch(query).split(' ').filter(Boolean))]

const pattern = (words: string[]) =>
  // Longest first, so "design" is marked whole when "des" was typed too.
  new RegExp([...words].sort((a, b) => b.length - a.length).map((w) => w.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')).join('|'), 'giu')

/** The text cut into pieces, with the searched words picked out. */
export function markParts(text: string, words: string[]): { text: string; hit: boolean }[] {
  if (words.length === 0) return [{ text, hit: false }]
  const parts: { text: string; hit: boolean }[] = []
  let at = 0
  for (const m of text.matchAll(pattern(words))) {
    if (m.index > at) parts.push({ text: text.slice(at, m.index), hit: false })
    parts.push({ text: m[0], hit: true })
    at = m.index + m[0].length
  }
  if (at < text.length) parts.push({ text: text.slice(at), hit: false })
  return parts
}

/** Words kept before the first match, so it stays in view on a narrow card. */
const LEAD = 24

/** The line of notes or the checklist step that has the words the title doesn't. Undefined when the title has them all. */
export function matchedLine(task: SearchTask, words: string[]): string | undefined {
  const title = normalizeSearch(task.title)
  const missing = words.filter((w) => !matchesWords([w], title))
  if (missing.length === 0) return
  const { prose, items } = parseDescription(task.description)
  let best = ''
  let most = 0
  for (const line of [...prose.split('\n'), ...items.map((i) => i.text)]) {
    const has = missing.filter((w) => matchesWords([w], normalizeSearch(line))).length
    if (has > most) [best, most] = [line.trim(), has]
  }
  if (!best) return
  const first = best.search(pattern(missing))
  if (first <= LEAD) return best
  const from = best.lastIndexOf(' ', first - LEAD / 2) + 1
  return from > 0 ? `…${best.slice(from)}` : best
}
