import { format, isValid } from 'date-fns'
import { STATUS_META } from './constants'
import { splitNames } from './nameList'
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

export type DateOrder = 'day' | 'month' | 'mixed'
const SLASHED = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b/

function calendarDate(year: number, month: number, day: number): string | null {
  const date = new Date(0)
  date.setFullYear(year, month - 1, day)
  date.setHours(0, 0, 0, 0)
  return year > 0 && isValid(date) && date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? format(date, 'yyyy-MM-dd') : null
}

function slashedDates(value: string) {
  const parts = SLASHED.exec(value)
  if (!parts) return null
  const first = Number(parts[1]), second = Number(parts[2]), year = Number(parts[3].padStart(4, '20'))
  return { day: calendarDate(year, second, first), month: calendarDate(year, first, second) }
}

/** Valid unambiguous rows establish a column order; contradictory rows don't establish either. */
function inferDateOrder(dates: string[], locale?: string): DateOrder {
  let day = false, month = false
  for (const value of dates) {
    const parsed = slashedDates(value)
    if (!parsed) continue
    if (parsed.day && !parsed.month) day = true
    if (parsed.month && !parsed.day) month = true
  }
  if (day && month) return 'mixed'
  if (day) return 'day'
  if (month) return 'month'
  const first = new Intl.DateTimeFormat(locale).formatToParts(new Date(2026, 0, 2)).find((p) => p.type === 'day' || p.type === 'month')
  return first?.type === 'day' ? 'day' : 'month'
}

function readDay(value: string, order: DateOrder): { date: string | null; ambiguous: boolean } {
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})(?!\d)/.exec(value)
  if (iso) return { date: calendarDate(Number(iso[1]), Number(iso[2]), Number(iso[3])), ambiguous: false }
  const slashed = slashedDates(value)
  if (slashed) {
    if (!slashed.day || !slashed.month || slashed.day === slashed.month) return { date: slashed.day ?? slashed.month, ambiguous: false }
    if (order === 'mixed') return { date: null, ambiguous: true }
    return { date: slashed[order], ambiguous: false }
  }
  const named = /^(?:(\d{1,2})[ -]([a-z]{3,9})\.?|([a-z]{3,9})\.? (\d{1,2})(?:st|nd|rd|th)?)[ ,-]+(\d{4})\b/i.exec(value)
  return {
    date: named ? calendarDate(Number(named[5]), MONTHS.indexOf((named[2] ?? named[3]).slice(0, 3).toLowerCase()) + 1, Number(named[1] ?? named[4])) : null,
    ambiguous: false,
  }
}

export interface TaskTable {
  /** The row of column names, needed again if some rows have to be retried. */
  header: string
  /** Keep the original column interpretation when only failed rows are retried. */
  dateOrder: DateOrder
  ambiguousDates: number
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
  { members, labels, locale, retryDateOrder }: { members: TeamMember[]; labels: Label[]; locale?: string; retryDateOrder?: DateOrder },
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
  const exactName = (name: string) => name.normalize('NFC').trim().toLowerCase()
  const match = <T extends { name: string }>(items: T[], name: string, exact: boolean) => {
    if (!exact) return findByName(items, name)
    // An explicitly quoted name is not a shorthand for somebody else.
    const matches = items.filter((item) => exactName(item.name) === exactName(name))
    return matches.length === 1 ? matches[0] : undefined
  }
  const leaveOut = (name: string, kind: 'labels' | 'people', max: number, taken: { name: string }[], exact: boolean) => {
    leftOut.add(name)
    const keyOf = exact ? exactName : slug
    const key = keyOf(name)
    // Two people with one name can't be told apart, and a third wouldn't help.
    if (key && name.length <= max && ![...missing[kind].values()].some((n) => keyOf(n) === key) && !taken.some((t) => keyOf(t.name) === key)) missing[kind].set(exactName(name), name)
  }
  // Stride's export puts ' before a cell a spreadsheet would run as a formula.
  const cell = (row: Row, field: Field) => (row.cells[at[field]] ?? '').trim().replace(/^'(?=\s*[=+\-@＝＋－＠])/u, '')
  const dateOrder = retryDateOrder ?? inferDateOrder(rows.filter((r) => cell(r, 'title')).map((r) => cell(r, 'due')), locale)
  let ambiguousDates = 0

  const tasks = rows.flatMap((row): ListedTask[] => {
    const title = cell(row, 'title').replace(/\s+/g, ' ')
    if (!title) return []
    const matches: QuickAddMatch[] = []
    const due = cell(row, 'due')
    const { date, ambiguous } = readDay(due, dateOrder)
    if (ambiguous) ambiguousDates++
    if (date) matches.push({ kind: 'due', raw: due, date })
    else if (due) leftOut.add(due)
    const priority = wordFor(PRIORITY_WORDS, cell(row, 'priority'))
    if (priority && priority !== 'normal') matches.push({ kind: 'priority', raw: priority, priority })
    for (const { name, exact } of splitNames(cell(row, 'labels'))) {
      const label = match(labels, name, exact)
      if (!label) leaveOut(name, 'labels', MAX_LABEL, labels, exact)
      else if (!matches.some((m) => m.kind === 'label' && m.label.id === label.id)) matches.push({ kind: 'label', raw: name, label })
    }
    for (const { name, exact } of splitNames(cell(row, 'people'))) {
      const member = match(members, name, exact)
      if (!member) leaveOut(name, 'people', MAX_PERSON, members, exact)
      else if (!matches.some((m) => m.kind === 'member' && m.member.id === member.id)) matches.push({ kind: 'member', raw: name, member })
    }
    const statusText = cell(row, 'status')
    const status = STATUSES.find((s) => plain(STATUS_META[s].label) === plain(statusText)) ?? wordFor(STATUS_WORDS, statusText)
    if (statusText && !status) leftOut.add(statusText)
    const short = shorten(title)
    const notes = [short === title ? '' : title, cell(row, 'notes').replace(/\r\n?/g, '\n')].filter(Boolean).join('\n\n')
    return [{ source: row.source, line: row.source, title: short, matches, done: false, status, full: null, notes: notes.slice(0, MAX_DESCRIPTION), checklist: [] }]
  })
  return { header: head.source, dateOrder, ambiguousDates, tasks, leftOut: [...leftOut], missing: { labels: [...missing.labels.values()], people: [...missing.people.values()] } }
}
