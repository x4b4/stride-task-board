import { MAX_LIST } from './taskList'
import { readTrello } from './trello'

export const MAX_FILE = 1_000_000
/** Trello's files carry the board's whole history along with its cards. */
const MAX_TRELLO = 20_000_000

/** Text for the list box, with a Trello board turned into rows. `cards` is set when the board has more than fit. */
export function toList(content: string): { text: string; cards: number } {
  const board = readTrello(content)
  return { text: board?.csv ?? content, cards: board && board.cards > MAX_LIST ? board.cards : 0 }
}

/** Reads a picked or dropped file, or says why it can't be used. */
export async function readListFile(file: File): Promise<{ text: string } | { error: string }> {
  const json = /\.json$/i.test(file.name)
  if (!json && !/\.(csv|tsv|txt|md)$/i.test(file.name)) return { error: 'Use a Trello, CSV or text file.' }
  if (file.size > (json ? MAX_TRELLO : MAX_FILE)) return { error: `That file is too big. The limit is ${json ? 20 : 1} MB.` }
  const text = await file.text().catch(() => '')
  if (!text.trim()) return { error: 'That file couldn’t be read.' }
  if (json && !readTrello(text)) return { error: 'That isn’t a Trello board.' }
  return { text }
}

/** The part of a pasted Stride link that holds shared tasks, if that's all there is. */
export function linkHash(text: string): string {
  const link = text.trim()
  if (!/^https?:\/\/\S+$/.test(link)) return ''
  try {
    return new URL(link).hash
  } catch {
    return ''
  }
}
