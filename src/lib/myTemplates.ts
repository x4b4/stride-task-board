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
/** Compare the version the user saw, not just the name being replaced. */
export const sameTemplate = (a: ListTemplate | null | undefined, b: ListTemplate | null | undefined) => a?.name === b?.name && a?.text === b?.text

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

/** Adds one, or replaces a matching version. A null expectation means the name must still be unused. */
export function saveTemplate({ name, text }: ListTemplate, expected?: ListTemplate | null): ListTemplate[] {
  const all = readTemplates()
  const entry = { name: name.trim(), text }
  const current = all.find((t) => sameName(t.name, entry.name))
  if (!entry.name || entry.name.length > MAX_TEMPLATE_NAME || !text.trim() || text.length > MAX_TEMPLATE_TEXT) return all
  if (expected !== undefined && !sameTemplate(current, expected)) return all
  if (!current && all.length >= MAX_TEMPLATES) return all
  return write(current ? all.map((t) => (sameName(t.name, name) ? entry : t)) : [...all, entry])
}

/** Remove only the version that was visible, and report what actually persisted. */
export function removeTemplate(name: string, expected?: ListTemplate): { templates: ListTemplate[]; removed: boolean } {
  const all = readTemplates()
  const current = all.find((t) => sameName(t.name, name))
  if (!current || (expected !== undefined && !sameTemplate(current, expected))) return { templates: all, removed: false }
  const templates = write(all.filter((t) => !sameName(t.name, name)))
  return { templates, removed: !templates.some((t) => sameName(t.name, name)) }
}
