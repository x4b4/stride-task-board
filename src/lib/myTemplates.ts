import { prefs } from './storage'

/** A list someone saved to use again. Plain text, like the ready-made ones. */
export interface ListTemplate {
  name: string
  text: string
}

export const MAX_TEMPLATES = 8
export const MAX_TEMPLATE_NAME = 30
/** Roomy for a list, and small enough that eight never crowd out a demo board's own storage. */
export const MAX_TEMPLATE_TEXT = 10_000
const KEY = 'stride-list-templates'

export const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** Skips anything damaged rather than breaking the window it opens in. */
export function parseTemplates(raw: string | null): ListTemplate[] {
  try {
    const value: unknown = JSON.parse(raw ?? '[]')
    if (!Array.isArray(value)) return []
    const found: ListTemplate[] = []
    for (const entry of value as Partial<ListTemplate>[]) {
      if (typeof entry?.name !== 'string' || typeof entry.text !== 'string') continue
      const name = entry.name.trim()
      if (!name || name.length > MAX_TEMPLATE_NAME || !entry.text.trim() || entry.text.length > MAX_TEMPLATE_TEXT) continue
      if (found.length < MAX_TEMPLATES && !found.some((t) => sameName(t.name, name))) found.push({ name, text: entry.text })
    }
    return found
  } catch {
    return []
  }
}

export const readTemplates = () => parseTemplates(prefs.get(KEY))

/** Saves the list and says what's stored now, which is unchanged when the browser refuses. */
function write(templates: ListTemplate[]): ListTemplate[] {
  prefs.set(KEY, templates.length ? JSON.stringify(templates) : null)
  return readTemplates()
}

/** Adds one, or replaces the one with that name in its place. Reads first, in case another tab added some. */
export function saveTemplate({ name, text }: ListTemplate): ListTemplate[] {
  const all = readTemplates()
  const entry = { name: name.trim(), text }
  return write(all.some((t) => sameName(t.name, name)) ? all.map((t) => (sameName(t.name, name) ? entry : t)) : [...all, entry])
}

export const removeTemplate = (name: string) => write(readTemplates().filter((t) => !sameName(t.name, name)))
