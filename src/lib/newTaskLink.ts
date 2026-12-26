import type { NewTask } from './types'

/**
 * `#new` opens a new task. What another app shares comes as `#new?title=…&text=…&url=…`: sw.js moves it
 * there from the phone's share menu, because the part after # never reaches a server.
 */
const PREFIX = '#new'

export const isNewTaskHash = (hash: string) => hash === PREFIX || hash.startsWith(`${PREFIX}?`)

export type SharedIn = Partial<Pick<NewTask, 'title' | 'description'>> & { list?: string }

/** One task to fill in, or several lines for the list window. */
export function readNewTask(hash: string): SharedIn {
  const given = new URLSearchParams(hash.slice(PREFIX.length))
  const [title, text, url] = ['title', 'text', 'url'].map((name) => (given.get(name) ?? '').replace(/\r\n?/g, '\n').trim())
  const lines = text.split('\n').filter((line) => line.trim())
  const trailing = text.match(/(?:^|\s)(https?:\/\/\S+)$/)?.[1] ?? ''
  // A browser may share a page as two lines: its title followed by the URL.
  // Keep a list of several items or an explicitly written list as a list.
  const page = lines.length === 2 && trailing && lines[1].trim() === trailing &&
    !/^(?:https?:\/\/|[-*+]\s|\d+[.)]\s|\[[ xX]\]\s)/.test(lines[0].trim())
  if (!title && !url && lines.length > 1 && !page) return { list: text }

  // Most Android apps put the address in the text, after the words. Remove
  // only that duplicate suffix, not a matching substring earlier in the text.
  const link = url || trailing
  const words = link && (text === link || trailing === link) ? text.slice(0, -link.length).trim() : text
  const name = title || words || link
  const short = clip(name.replace(/\s+/g, ' '), 200)
  const note = [name.length > 200 ? name : '', words === name ? '' : words].filter(Boolean).join('\n')
  const source = link === name ? '' : link
  // Keep the source URL whole when a lengthy passage uses up the note field.
  const description = source && source.length <= 4950
    ? [clip(note, 4950 - source.length - 1).trimEnd(), source].filter(Boolean).join('\n')
    : clip([note, source].filter(Boolean).join('\n'), 4950)
  return { title: short, description }
}

/** Do not split a Unicode character at the field limit. */
function clip(text: string, limit: number): string {
  return text.slice(0, Math.max(0, limit)).replace(/[\uD800-\uDBFF]$/, '')
}
