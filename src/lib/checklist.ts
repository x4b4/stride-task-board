/**
 * Checklists live inside the task description as Markdown task items
 * (`- [ ] Write tests`), so they need no extra table and stay readable anywhere
 * the description is shown. The UI edits the prose and the items separately.
 */
export interface ChecklistItem {
  text: string
  done: boolean
}

const ITEM = /^\s*[-*] \[([ xX])\] (.*)$/

export function parseDescription(description: string | null): { prose: string; items: ChecklistItem[] } {
  const prose: string[] = []
  const items: ChecklistItem[] = []
  for (const line of (description ?? '').split('\n')) {
    const m = ITEM.exec(line)
    if (m) items.push({ done: m[1] !== ' ', text: m[2].trim() })
    else prose.push(line)
  }
  return { prose: prose.join('\n').trim(), items }
}

export function serializeDescription(prose: string, items: ChecklistItem[]): string | null {
  const list = items.map((i) => `- [${i.done ? 'x' : ' '}] ${i.text}`).join('\n')
  return [prose.trim(), list].filter(Boolean).join('\n\n') || null
}
