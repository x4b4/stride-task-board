import { format, isValid } from 'date-fns'
import { STATUS_META } from './constants'
import { findByName, slug, type QuickAddMatch } from './quickAdd'
import { MAX_DESCRIPTION, shorten, type ListedTask } from './taskList'
import { STATUSES, type Label, type Priority, type Status, type TeamMember } from './types'

/** Column names from Stride's own export and from Trello, Asana, Jira and hand-made sheets. */
const COLUMNS = {
  title: ['title', 'task', 'taskname', 'name', 'cardname', 'summary', 'todo'],
  status: ['status', 'list', 'listname', 'column', 'sectioncolumn', 'section', 'state'],
  priority: ['priority'],
  due: ['duedate', 'due', 'deadline'],
  people: ['assignees', 'assignee', 'assignedto', 'owner', 'members', 'people', 'person'],
  labels: ['labels', 'label', 'tags', 'tag'],
  notes: ['description', 'notes', 'note', 'details', 'carddescription'],
} as const
type Field = keyof typeof COLUMNS
const FIELDS = Object.keys(COLUMNS) as Field[]

const STATUS_WORDS: Record<Status, string[]> = {
  todo: ['todo', 'backlog', 'open', 'new', 'notstarted', 'planned', 'inbox', 'ideas', 'next', 'later', 'today', 'thisweek'],
  in_progress: ['inprogress', 'doing', 'started', 'active', 'wip'],
  in_review: ['inreview', 'review', 'testing', 'qa'],
  done: ['done', 'complete', 'completed', 'closed', 'finished', 'resolved'],
}
const PRIORITY_WORDS: Record<Priority, string[]> = {
  high: ['high', 'highest', 'urgent', 'critical'],
  normal: ['normal', 'medium'],
  low: ['low', 'lowest'],
}
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
const wordFor = <K extends string>(words: Record<K, readonly string[]>, text: string) =>
  (Object.keys(words) as K[]).find((key) => words[key].includes(plain(text)))

interface Row { cells: string[]; source: string }

/** Rows of a CSV file or cells copied from a spreadsheet. Quoted cells can hold commas and new lines. */
function readRows(text: string, separator: string): Row[] {
  const rows: Row[] = []
  let cells: string[] = []
  let cell = ''
  let quoted = false
  let start = 0
  const endRow = (end: number) => {
    cells.push(cell)
    if (cells.some((c) => c.trim())) rows.push({ cells, source: text.slice(start, end) })
    cells = []
    cell = ''
  }
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c !== '"') cell += c
      else if (text[i + 1] === '"') cell += text[++i]
      else quoted = false
    } else if (c === '"' && !cell) quoted = true
    else if (c === separator) {
      cells.push(cell)
      cell = ''
    } else if (c === '\n') {
      endRow(i)
      start = i + 1
    } else if (c !== '\r') cell += c
  }
  endRow(text.length)
  return rows
}

type Order = 'day' | 'month'
const SLASHED = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b/

/** Whether 3/4 means April 3 or March 4: a day past 12 anywhere in the column settles it, or else where the reader is. */
function dayOrder(dates: string[], locale?: string): Order {
  const parts = dates.map((d) => SLASHED.exec(d)).filter((p) => p !== null)
  if (parts.some((p) => Number(p[1]) > 12)) return 'day'
  if (parts.some((p) => Number(p[2]) > 12)) return 'month'
  const first = new Intl.DateTimeFormat(locale).formatToParts(new Date(2026, 0, 2)).find((p) => p.type === 'day' || p.type === 'month')
  return first?.type === 'day' ? 'day' : 'month'
}

function readDay(value: string, order: Order): string | null {
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})(?!\d)/.exec(value)
  const slashed = SLASHED.exec(value)
  const named = /^(?:(\d{1,2})[ -]([a-z]{3,9})\.?|([a-z]{3,9})\.? (\d{1,2})(?:st|nd|rd|th)?)[ ,-]+(\d{4})\b/i.exec(value)
  const [year, month, day] = iso
    ? [iso[1], iso[2], iso[3]].map(Number)
    : slashed
      ? [slashed[3].padStart(4, '20'), order === 'day' ? slashed[2] : slashed[1], order === 'day' ? slashed[1] : slashed[2]].map(Number)
      : named
        ? [Number(named[5]), MONTHS.indexOf((named[2] ?? named[3]).slice(0, 3).toLowerCase()) + 1, Number(named[1] ?? named[4])]
        : [0, 0, 0]
  const date = new Date(year, month - 1, day)
  return year && isValid(date) && date.getMonth() === month - 1 && date.getDate() === day ? format(date, 'yyyy-MM-dd') : null
}

export interface TaskTable {
  /** The row of column names, needed again if some rows have to be retried. */
  header: string
  tasks: ListedTask[]
  /** Names and dates that couldn't be used, so nothing goes missing quietly. */
  leftOut: string[]
  /** The left-out names that could be added to the board. */
  missing: { labels: string[]; people: string[] }
}

/** The longest names a board takes. */
const MAX_LABEL = 30
const MAX_PERSON = 60


/** Reads a table of tasks, or returns null when the text is an ordinary list. */
export function parseTaskTable(
  pasted: string,
  { members, labels, locale }: { members: TeamMember[]; labels: Label[]; locale?: string },
): TaskTable | null {
  const text = pasted.replace(/^\uFEFF/, '').trimStart()
  const firstLine = text.split('\n', 1)[0]
  const separator = ['\t', ';', ','].find((s) => firstLine.includes(s))
  if (!separator) return null
  const [head, ...rows] = readRows(text, separator)
  if (!head) return null // delimiters alone are not a table
  const names = head.cells.map(plain)
  const at = Object.fromEntries(
    FIELDS.map((field) => [field, COLUMNS[field].map((name) => names.indexOf(name)).find((i) => i >= 0) ?? -1]),
  ) as Record<Field, number>
  // A title and something else to read. “Task, notes and a pen” on its own is just a line.
  if (rows.length === 0 || at.title < 0 || FIELDS.filter((f) => at[f] >= 0).length < 2) return null

  const leftOut = new Set<string>()
  const missing = { labels: new Map<string, string>(), people: new Map<string, string>() }
  const leaveOut = (name: string, kind: 'labels' | 'people', max: number, taken: { name: string }[]) => {
    leftOut.add(name)
    const key = slug(name)
    // Two people with one name can't be told apart, and a third wouldn't help.
    if (key && name.length <= max && !missing[kind].has(key) && !taken.some((t) => slug(t.name) === key)) missing[kind].set(key, name)
  }
  // Stride's export puts ' before a cell a spreadsheet would run as a formula.
  const cell = (row: Row, field: Field) => (row.cells[at[field]] ?? '').trim().replace(/^'(?=\s*[=+\-@＝＋－＠])/u, '')
  const order = dayOrder(rows.map((r) => cell(r, 'due')), locale)

  const tasks = rows.flatMap((row): ListedTask[] => {
    const title = cell(row, 'title').replace(/\s+/g, ' ')
    if (!title) return []
    const matches: QuickAddMatch[] = []
    const due = cell(row, 'due')
    const date = due && readDay(due, order)
    if (date) matches.push({ kind: 'due', raw: due, date })
    else if (due) leftOut.add(due)
    const priority = wordFor(PRIORITY_WORDS, cell(row, 'priority'))
    if (priority && priority !== 'normal') matches.push({ kind: 'priority', raw: priority, priority })
    for (const name of cell(row, 'labels').split(/[;,|]/).map((n) => n.trim()).filter(Boolean)) {
      const label = findByName(labels, name)
      if (!label) leaveOut(name, 'labels', MAX_LABEL, labels)
      else if (!matches.some((m) => m.kind === 'label' && m.label.id === label.id)) matches.push({ kind: 'label', raw: name, label })
    }
    for (const name of cell(row, 'people').split(/[;,|]/).map((n) => n.trim()).filter(Boolean)) {
      const member = findByName(members, name)
      if (!member) leaveOut(name, 'people', MAX_PERSON, members)
      else if (!matches.some((m) => m.kind === 'member' && m.member.id === member.id)) matches.push({ kind: 'member', raw: name, member })
    }
    const statusText = cell(row, 'status')
    const status = STATUSES.find((s) => plain(STATUS_META[s].label) === plain(statusText)) ?? wordFor(STATUS_WORDS, statusText)
    if (statusText && !status) leftOut.add(statusText)
    const short = shorten(title)
    const notes = [short === title ? '' : title, cell(row, 'notes').replace(/\r\n?/g, '\n')].filter(Boolean).join('\n\n')
    return [{ source: row.source, line: row.source, title: short, matches, done: false, status, full: null, notes: notes.slice(0, MAX_DESCRIPTION), checklist: [] }]
  })
  return { header: head.source, tasks, leftOut: [...leftOut], missing: { labels: [...missing.labels.values()], people: [...missing.people.values()] } }
}
