import { formatEstimate } from './duration'
import { FENCE } from './markdown'
import { REPEATS, type Repeat } from './types'

/**
 * Checklists live inside the task description as Markdown task items
 * (`- [ ] Write tests`), so they need no extra table and stay readable anywhere
 * the description is shown. The UI edits the prose and the items separately.
 * A repeating task has a line of its own, `Repeats every week`, for the same reason,
 * one that waits on others has `Waiting on #<id>, #<id>`, and an estimate is `Takes 1h 30m`
 * and time already spent is `Spent 25m`.
 */
export interface ChecklistItem {
  text: string
  done: boolean
}

const ITEM = /^\s*[-*] \[([ xX])\] (.*)$/
const REPEAT = /^Repeats every (.+)$/i
const WAITING = /^Waiting on (#[\w-]+(?:, #[\w-]+)*)$/
const TIME = /^(Takes|Spent) (?=\d)(?:(\d{1,2})h)?(?: ?([1-5]?\d)m)?$/
const waitsOf = (line: string) => WAITING.exec(line.trim())?.[1].split(', ').map((id) => id.slice(1))
const repeatOf = (line: string) => REPEATS.find((r) => r === REPEAT.exec(line.trim())?.[1].toLowerCase())
const timeOf = (line: string) => {
  const m = TIME.exec(line.trim())
  const minutes = m ? Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : 0
  return m && minutes ? { kind: m[1], minutes } : undefined
}

export interface Description {
  prose: string
  items: ChecklistItem[]
  repeat?: Repeat
  waitsOn?: string[]
  /** Minutes. */
  estimate?: number
  /** Minutes. */
  spent?: number
}

/** Only complete code blocks are literal; a lone fence in old notes must not swallow saved task fields. */
function literalCodeLines(lines: string[]): Set<number> {
  const literal = new Set<number>()
  let start = -1
  for (const [i, line] of lines.entries()) {
    if (!FENCE.test(line)) continue
    if (start < 0) start = i
    else {
      for (let j = start; j <= i; j++) literal.add(j)
      start = -1
    }
  }
  return literal
}

export function parseDescription(description: string | null): Description {
  const prose: string[] = []
  const items: ChecklistItem[] = []
  let repeat: Repeat | undefined
  let waitsOn: string[] | undefined
  let estimate: number | undefined
  let spent: number | undefined
  const lines = (description ?? '').split('\n')
  const literal = literalCodeLines(lines)
  for (const [i, line] of lines.entries()) {
    if (literal.has(i)) {
      prose.push(line)
      continue
    }
    const m = ITEM.exec(line)
    const every = repeatOf(line)
    const waits = waitsOf(line)
    const time = timeOf(line)
    if (m) items.push({ done: m[1] !== ' ', text: m[2].trim() })
    else if (every) repeat = every
    else if (waits) waitsOn = [...new Set([...(waitsOn ?? []), ...waits])]
    else if (time?.kind === 'Takes') estimate = time.minutes
    else if (time) spent = time.minutes
    else prose.push(line)
  }
  return { prose: prose.join('\n').trim(), items, repeat, waitsOn, estimate, spent }
}

export function serializeDescription(prose: string, items: ChecklistItem[], repeat?: Repeat, waitsOn: string[] = [], estimate?: number, spent?: number): string | null {
  const list = items.map((i) => `- [${i.done ? 'x' : ' '}] ${i.text}`).join('\n')
  const waits = waitsOn.length > 0 && `Waiting on ${waitsOn.map((id) => `#${id}`).join(', ')}`
  return [prose.trim(), list, estimate && `Takes ${formatEstimate(estimate)}`, spent && `Spent ${formatEstimate(spent)}`, repeat && `Repeats every ${repeat}`, waits].filter(Boolean).join('\n\n') || null
}

/** The same description with some parts replaced. An undefined part is removed. */
export function changeDescription(description: string | null, change: Partial<Description>): string | null {
  const { prose, items, repeat, waitsOn, estimate, spent } = { ...parseDescription(description), ...change }
  return serializeDescription(prose, items, repeat, waitsOn, estimate, spent)
}

/** One step per pasted line, with optional list bullets and task markers. */
export function parsePastedChecklist(text: string): ChecklistItem[] {
  return text.split(/\r\n?|\n/).flatMap((raw) => {
    const line = raw.trim()
    if (!line) return []
    const [prefix, box, mark] = /^(?:[-*+•◦▪–—]\s+|\d+[.)]\s+)?(?:\[([ xX]?)\]\s+|([☐☑☒✓✔✅])\uFE0F?\s*)?/.exec(line + ' ')!
    const text = line.slice(prefix.length).replace(/\s+/g, ' ').trim()
    if (!text) return []
    return [{ text, done: box?.toLowerCase() === 'x' || (mark !== undefined && mark !== '☐') }]
  })
}

/** The same description with one checklist item ticked or unticked. */
export function toggleChecklistItem(description: string | null, index: number): string | null {
  const { items } = parseDescription(description)
  return changeDescription(description, { items: items.map((item, i) => (i === index ? { ...item, done: !item.done } : item)) })
}

/** The description without one step, and where that step was. Undefined if it's no longer there. */
export function takeStep(description: string | null, index: number, text: string): { description: string | null; index: number } | undefined {
  const { items } = parseDescription(description)
  // The list may have changed since: the same place first, then the same words.
  const at = items[index]?.text === text ? index : items.findIndex((item) => item.text === text)
  if (at < 0) return
  return { description: changeDescription(description, { items: items.filter((_, i) => i !== at) }), index: at }
}

/** Puts a step back where it was, or at the end of a list that's now shorter. */
export function putStepBack(description: string | null, index: number, step: ChecklistItem): string | null {
  const { items } = parseDescription(description)
  return changeDescription(description, { items: [...items.slice(0, index), step, ...items.slice(index)] })
}

/** The next visible step in a checklist. Hidden completed items keep their original slots. */
export function checklistMoveTarget(items: ChecklistItem[], from: number, direction: -1 | 1, hideDone = false): number {
  if (!items[from] || (hideDone && items[from].done)) return from
  for (let to = from + direction; to >= 0 && to < items.length; to += direction) {
    if (!hideDone || !items[to].done) return to
  }
  return from
}

export function swapChecklistItems(items: ChecklistItem[], from: number, to: number): ChecklistItem[] {
  if (!items[from] || !items[to] || from === to) return items
  const next = [...items]
  ;[next[from], next[to]] = [next[to], next[from]]
  return next
}

/** The description with task ids replaced by titles, or left out, for places people read or search. */
export function withoutIds(description: string | null, titleOf?: (id: string) => string | undefined): string {
  const lines = (description ?? '').split('\n')
  const literal = literalCodeLines(lines)
  const waitsAt = (line: string, i: number) => literal.has(i) ? undefined : waitsOf(line)
  if (!lines.some(waitsAt)) return description ?? ''
  const readable = lines.flatMap((line, i) => {
    const waits = waitsAt(line, i)
    if (!waits) return [line]
    const titles = waits.map((id) => titleOf?.(id)).filter(Boolean)
    return titles.length > 0 ? [`Waiting on ${titles.join('; ')}`] : []
  })
  return readable.join('\n').trim()
}

/** Export dependencies without resolving titles of tasks outside the file. Keep ordinary notes and code literal. */
export function exportDescription(description: string | null, titles: ReadonlyMap<string, string>, known: ReadonlySet<string>): string {
  const lines = (description ?? '').split('\n')
  const literal = literalCodeLines(lines)
  const waits = (line: string, i: number) => literal.has(i) ? undefined : waitsOf(line)
  const ids = [...new Set(lines.flatMap((line, i) => waits(line, i) ?? []))]
  if (!ids.length) return description ?? ''
  const names = ids.flatMap((id) => titles.get(id) ?? [])
  const outside = ids.filter((id) => !titles.has(id) && known.has(id)).length
  if (outside) names.push(`${outside} ${outside === 1 ? 'task' : 'tasks'} outside export`)
  let written = false
  return lines.flatMap((line, i) => {
    if (!waits(line, i)) return [line]
    if (written) return []
    written = true
    return names.length ? [`Waiting on ${names.join('; ')}`] : []
  }).join('\n').trim()
}

/** Reset checked items and time spent, and remove recognized repeat lines without expanding or changing the prose. */
export function freshDescription(description: string | null): string | null {
  const lines = (description ?? '').split('\n')
  const literal = literalCodeLines(lines)
  return lines.flatMap((line, i) => {
    if (literal.has(i)) return [line]
    if (repeatOf(line) || timeOf(line)?.kind === 'Spent') return []
    return [ITEM.test(line) ? line.replace(/^(\s*[-*] \[)[xX](\])/, '$1 $2') : line]
  }).join('\n').trim() || null
}
