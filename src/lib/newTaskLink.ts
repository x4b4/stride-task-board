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
  if (!title && !url && lines.length > 1) return { list: text }

  // Most Android apps put the address in the text, after the words.
  const link = url || text.match(/https?:\/\/\S+$/)?.[0] || ''
  const words = text.replace(link, '').trim()
  const name = title || words || link
  const notes = [words, link].filter((part) => part && part !== name).join('\n')
  // A long passage keeps its end in the description.
  const short = name.replace(/\s+/g, ' ').slice(0, 200)
  return { title: short, description: (name.length > 200 ? [name, notes].filter(Boolean).join('\n') : notes).slice(0, 4950) }
}
