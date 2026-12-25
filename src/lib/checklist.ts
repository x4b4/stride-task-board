import { formatEstimate } from './duration'
import { REPEATS, type Repeat } from './types'

/**
 * Checklists live inside the task description as Markdown task items
 * (`- [ ] Write tests`), so they need no extra table and stay readable anywhere
 * the description is shown. The UI edits the prose and the items separately.
 * A repeating task has a line of its own, `Repeats every week`, for the same reason,
 * one that waits on others has `Waiting on #<id>, #<id>`, and an estimate is `Takes 1h 30m`.
 */
export interface ChecklistItem {
  text: string
  done: boolean
}

const ITEM = /^\s*[-*] \[([ xX])\] (.*)$/
const REPEAT = /^Repeats every (.+)$/i
const WAITING = /^Waiting on (#[\w-]+(?:, #[\w-]+)*)$/
const TAKES = /^Takes (?=\d)(?:(\d{1,2})h)?(?: ?([1-5]?\d)m)?$/
const waitsOf = (line: string) => WAITING.exec(line.trim())?.[1].split(', ').map((id) => id.slice(1))
const repeatOf = (line: string) => REPEATS.find((r) => r === REPEAT.exec(line.trim())?.[1].toLowerCase())
const minutesOf = (line: string) => {
  const m = TAKES.exec(line.trim())
  return m ? Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0) : 0
}

export function parseDescription(description: string | null): { prose: string; items: ChecklistItem[]; repeat?: Repeat; waitsOn?: string[]; /** Minutes. */ estimate?: number } {
  const prose: string[] = []
  const items: ChecklistItem[] = []
  let repeat: Repeat | undefined
  let waitsOn: string[] | undefined
  let estimate: number | undefined
  for (const line of (description ?? '').split('\n')) {
    const m = ITEM.exec(line)
    const every = repeatOf(line)
    const waits = waitsOf(line)
    const minutes = minutesOf(line)
    if (m) items.push({ done: m[1] !== ' ', text: m[2].trim() })
    else if (every) repeat = every
    else if (waits) waitsOn = [...new Set([...(waitsOn ?? []), ...waits])]
    else if (minutes) estimate = minutes
    else prose.push(line)
  }
  return { prose: prose.join('\n').trim(), items, repeat, waitsOn, estimate }
}

export function serializeDescription(prose: string, items: ChecklistItem[], repeat?: Repeat, waitsOn: string[] = [], estimate?: number): string | null {
  const list = items.map((i) => `- [${i.done ? 'x' : ' '}] ${i.text}`).join('\n')
  const waits = waitsOn.length > 0 && `Waiting on ${waitsOn.map((id) => `#${id}`).join(', ')}`
  return [prose.trim(), list, estimate && `Takes ${formatEstimate(estimate)}`, repeat && `Repeats every ${repeat}`, waits].filter(Boolean).join('\n\n') || null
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
  const { prose, items, repeat, waitsOn, estimate } = parseDescription(description)
  return serializeDescription(prose, items.map((item, i) => (i === index ? { ...item, done: !item.done } : item)), repeat, waitsOn, estimate)
}

/** The description without one step, and where that step was. Undefined if it's no longer there. */
export function takeStep(description: string | null, index: number, text: string): { description: string | null; index: number } | undefined {
  const { prose, items, repeat, waitsOn, estimate } = parseDescription(description)
  // The list may have changed since: the same place first, then the same words.
  const at = items[index]?.text === text ? index : items.findIndex((item) => item.text === text)
  if (at < 0) return
  return { description: serializeDescription(prose, items.filter((_, i) => i !== at), repeat, waitsOn, estimate), index: at }
}

/** Puts a step back where it was, or at the end of a list that's now shorter. */
export function putStepBack(description: string | null, index: number, step: ChecklistItem): string | null {
  const { prose, items, repeat, waitsOn, estimate } = parseDescription(description)
  return serializeDescription(prose, [...items.slice(0, index), step, ...items.slice(index)], repeat, waitsOn, estimate)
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
  if (!lines.some(waitsOf)) return description ?? ''
  const readable = lines.flatMap((line) => {
    const waits = waitsOf(line)
    if (!waits) return [line]
    const titles = waits.map((id) => titleOf?.(id)).filter(Boolean)
    return titles.length > 0 ? [`Waiting on ${titles.join('; ')}`] : []
  })
  return readable.join('\n').trim()
}

/** Reset checked items and remove recognized repeat lines without expanding or changing the prose. */
export function freshDescription(description: string | null): string | null {
  const lines = (description ?? '').split('\n').filter((line) => !repeatOf(line))
  return lines.map((line) => ITEM.test(line) ? line.replace(/^(\s*[-*] \[)[xX](\])/, '$1 $2') : line).join('\n').trim() || null
}
