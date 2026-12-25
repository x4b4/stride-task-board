import { changeDescription, withoutIds } from './checklist'
import { tasksCsv } from './taskCsv'
import { MAX_LIST } from './taskList'
import { parseTaskTable } from './taskTable'
import type { Label, Task, TeamMember } from './types'

/** Tasks sent as a link travel in the address itself, `#add=<tasks>`. The part after # never reaches a server. */
const PREFIX = '#add='
/** Longer links get cut short by some chat and email apps. */
const MAX_LINK = 8000
/** A small link can unpack into something enormous. */
const MAX_TEXT = 1_000_000

export const TOO_LONG = 'too-long'

/** The bytes after a trip through a stream, giving up past the limit. */
async function through(bytes: Uint8Array<ArrayBuffer>, stream: CompressionStream | DecompressionStream, limit = Infinity): Promise<Uint8Array<ArrayBuffer>> {
  const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader()
  const chunks: Uint8Array<ArrayBuffer>[] = []
  let size = 0
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    size += part.value.length
    if (size > limit) {
      void reader.cancel()
      throw new Error(TOO_LONG)
    }
    chunks.push(part.value)
  }
  return new Uint8Array(await new Blob(chunks).arrayBuffer())
}

/** A link that offers copies of these tasks. Time spent, comments and tasks they wait on stay behind. */
export async function shareLink(currentUrl: string, tasks: Task[], members: TeamMember[], labels: Label[]): Promise<string> {
  if (tasks.length > MAX_LIST) throw new Error(TOO_LONG)
  const copies = tasks.map((t) => ({ ...t, comment_count: 0, description: changeDescription(withoutIds(t.description), { spent: undefined }) }))
  const packed = await through(new TextEncoder().encode(tasksCsv(copies, members, labels)), new CompressionStream('deflate-raw'))
  if (packed.length > MAX_LINK) throw new Error(TOO_LONG)
  const url = new URL(currentUrl)
  const code = btoa(String.fromCharCode(...packed)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
  // Nothing else from the sender's address, except the choice of demo mode.
  const link = `${url.origin}${url.pathname}${url.searchParams.has('demo') ? '?demo' : ''}${PREFIX}${code}`
  if (link.length > MAX_LINK) throw new Error(TOO_LONG)
  return link
}

export const isShareHash = (hash: string) => hash.startsWith(PREFIX)

/** The table of tasks a link carries, or null when it's damaged. */
export async function readShare(hash: string): Promise<string | null> {
  if (!isShareHash(hash) || hash.length > MAX_LINK) return null
  try {
    const code = hash.slice(PREFIX.length)
    if (!/^[a-zA-Z0-9_-]+$/.test(code)) return null
    const packed = Uint8Array.from(atob(code.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
    const text = new TextDecoder('utf-8', { fatal: true }).decode(await through(packed, new DecompressionStream('deflate-raw'), MAX_TEXT))
    // A share contains a task table, not arbitrary text. Validate before opening the preview.
    const table = parseTaskTable(text, { members: [], labels: [] })
    return table && table.tasks.length > 0 && table.tasks.length <= MAX_LIST ? text : null
  } catch {
    return null
  }
}
