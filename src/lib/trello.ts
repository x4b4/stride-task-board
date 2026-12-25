import { format, isValid } from 'date-fns'
import { serializeDescription } from './checklist'
import { STATUS_META } from './constants'
import { csvRows } from './taskCsv'
import { MAX_DESCRIPTION, MAX_LIST } from './taskList'

type Item = Record<string, unknown>

const list = (value: unknown): Item[] => (Array.isArray(value) ? value.filter((v): v is Item => typeof v === 'object' && v !== null) : [])
const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '')
const byPlace = (a: Item, b: Item) => (Number(a.pos) || 0) - (Number(b.pos) || 0)
/** Commas and the like separate names in a cell, so one inside a name becomes a space. */
const names = (items: string[]) => items.map((n) => n.replace(/[;,|\s]+/g, ' ').trim()).filter(Boolean).join('; ')

export interface TrelloBoard {
  /** The cards as a spreadsheet, for `parseTaskTable`. */
  csv: string
  /** Cards that aren't archived, including any past the limit. */
  cards: number
}

/**
 * Reads the JSON file Trello saves from “Export as JSON”, or returns null for anything else.
 * Archived cards and lists stay behind. Past the limit, finished cards are the first to go.
 */
export function readTrello(json: string): TrelloBoard | null {
  if (!/^\uFEFF?\s*\{/.test(json)) return null
  let board: Item
  try {
    board = JSON.parse(json.replace(/^\uFEFF/, '')) as Item
  } catch {
    return null
  }
  if (!Array.isArray(board.lists) || !Array.isArray(board.cards)) return null

  const people = new Map(list(board.members).map((m) => [m.id, text(m.fullName) || text(m.username)]))
  const labels = new Map(list(board.labels).map((l) => [l.id, text(l.name)]))
  const checklists = list(board.checklists).sort(byPlace)
  const cards = list(board.lists)
    .filter((l) => !l.closed)
    .sort(byPlace)
    .flatMap((l) => list(board.cards).filter((c) => c.idList === l.id && !c.closed && text(c.name)).sort(byPlace).map((card) => ({ card, column: text(l.name) })))

  const done = STATUS_META.done.label
  const rows = cards.map(({ card, column }) => {
    const due = new Date(text(card.due))
    const steps = checklists
      .filter((c) => c.idCard === card.id)
      .flatMap((c) => list(c.checkItems).sort(byPlace))
      .map((i) => ({ text: text(i.name).replace(/\s+/g, ' '), done: i.state === 'complete' }))
      .filter((i) => i.text)
    // A long description gives way before the steps do.
    const room = MAX_DESCRIPTION - (serializeDescription('', steps)?.length ?? 0) - 2
    const ids = (value: unknown, from: Map<unknown, string>) => names((Array.isArray(value) ? value : []).map((id) => from.get(id) ?? ''))
    return [
      text(card.name),
      card.dueComplete === true ? done : column,
      isValid(due) ? format(due, 'yyyy-MM-dd') : '', // Trello keeps the time in UTC; the day is the reader's own.
      ids(card.idMembers, people),
      ids(card.idLabels, labels),
      serializeDescription(text(card.desc).slice(0, Math.max(0, room)), steps) ?? '',
    ]
  })
  const finished = (row: string[]) => /^(done|completed?|finished|closed)$/i.test(row[1])
  const kept = rows.length > MAX_LIST ? [...rows.filter((r) => !finished(r)), ...rows.filter(finished)].slice(0, MAX_LIST) : rows
  return { csv: csvRows([['Title', 'Status', 'Due date', 'Assignees', 'Labels', 'Description'], ...kept]), cards: rows.length }
}
