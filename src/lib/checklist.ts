import { REPEATS, type Repeat } from './types'

/**
 * Checklists live inside the task description as Markdown task items
 * (`- [ ] Write tests`), so they need no extra table and stay readable anywhere
 * the description is shown. The UI edits the prose and the items separately.
 * A repeating task has a line of its own, `Repeats every week`, for the same reason.
 */
export interface ChecklistItem {
  text: string
  done: boolean
}

const ITEM = /^\s*[-*] \[([ xX])\] (.*)$/
const REPEAT = /^Repeats every (.+)$/i
const repeatOf = (line: string) => REPEATS.find((r) => r === REPEAT.exec(line.trim())?.[1].toLowerCase())

export function parseDescription(description: string | null): { prose: string; items: ChecklistItem[]; repeat?: Repeat } {
  const prose: string[] = []
  const items: ChecklistItem[] = []
  let repeat: Repeat | undefined
  for (const line of (description ?? '').split('\n')) {
    const m = ITEM.exec(line)
    const every = repeatOf(line)
    if (m) items.push({ done: m[1] !== ' ', text: m[2].trim() })
    else if (every) repeat = every
    else prose.push(line)
  }
  return { prose: prose.join('\n').trim(), items, repeat }
}

export function serializeDescription(prose: string, items: ChecklistItem[], repeat?: Repeat): string | null {
  const list = items.map((i) => `- [${i.done ? 'x' : ' '}] ${i.text}`).join('\n')
  return [prose.trim(), list, repeat && `Repeats every ${repeat}`].filter(Boolean).join('\n\n') || null
}

/** Reset checked items and remove recognized repeat lines without expanding or changing the prose. */
export function freshDescription(description: string | null): string | null {
  const lines = (description ?? '').split('\n').filter((line) => !repeatOf(line))
  return lines.map((line) => ITEM.test(line) ? line.replace(/^(\s*[-*] \[)[xX](\])/, '$1 $2') : line).join('\n').trim() || null
}
