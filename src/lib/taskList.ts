import { serializeDescription, type ChecklistItem } from './checklist'
import { GAP, topOf } from './position'
import { parseQuickAdd, quickAddEstimate, quickAddFields, quickAddRepeat, type QuickAddMatch } from './quickAdd'
import type { Label, NewTask, Status, Task, TeamMember } from './types'

/** Enough for a long meeting's notes without flooding a board by accident. */
export const MAX_LIST = 100
const MAX_TITLE = 200
export const MAX_DESCRIPTION = 5000

export interface ListedTask {
  /** The lines it came from, so ones that couldn't be saved can stay in the box. */
  source: string
  /** Its own line without the bullet. Tells lines apart when a word is put back in one title. */
  line: string
  title: string
  matches: QuickAddMatch[]
  /** Ticked off in the pasted list, so it belongs in Done. */
  done: boolean
  /** Set when the line is too long for a title: the whole line, for the description. */
  full: string | null
  checklist: ChecklistItem[]
  /** From a spreadsheet: its own column on the board, and its description. */
  status?: Status
  notes?: string
}

/** The column a task goes in, when `status` is the one picked for the rest. */
export const statusOf = (task: ListedTask, status: Status): Status => task.status ?? (task.done ? 'done' : status)

const HEADING = /^#{1,6}\s/
// “- ”, “* ”, “• ”, “1. ” or “2) ”, then maybe a checkbox. A checkbox alone counts too.
const BULLET = /^(?:[-*+•◦▪–—]\s+|\d{1,3}[.)]\s+)?(?:\[([ xX]?)\]\s+|([☐☑☒✓✔✅])\uFE0F?\s*)?/

/** How far a line is indented, with a tab counting as four spaces. */
const indentOf = (line: string) => /^\s*/.exec(line)![0].replace(/\t/g, '    ').length

const describeTask = (task: Pick<ListedTask, 'full' | 'checklist' | 'matches'>, done = false) =>
  serializeDescription(task.full ?? '', task.checklist, done ? undefined : quickAddRepeat(task.matches), undefined, quickAddEstimate(task.matches))

export function shorten(title: string): string {
  if (title.length <= MAX_TITLE) return title
  const cut = title.slice(0, MAX_TITLE - 1)
  // Between words, unless it's one enormous word.
  return `${cut.slice(0, cut.lastIndexOf(' ') > MAX_TITLE / 2 ? cut.lastIndexOf(' ') : undefined).trimEnd()}…`
}

/** Text with more than one line that says something. Anything less is an ordinary quick add. */
export const isList = (text: string) => text.split(/\r?\n/).filter((l) => l.trim()).length > 1

/**
 * Reads a pasted list into tasks, one per line. Bullets, numbers and checkboxes are
 * dropped, each line can use quick add's shorthand, and indented lines become the
 * checklist of the task above them. Markdown headings are counted, not added.
 */
export function parseTaskList(
  text: string,
  { members, labels, keep = {}, now, defaultStatus = 'todo' }: { members: TeamMember[]; labels: Label[]; keep?: Record<string, string[]>; now?: Date; defaultStatus?: Status },
): { tasks: ListedTask[]; headings: string[] } {
  const tasks: ListedTask[] = []
  const headings: string[] = []
  let parentIndent = 0
  for (const raw of text.split(/\r?\n/)) {
    const trimmed = raw.trim()
    if (!trimmed) continue
    if (HEADING.test(trimmed)) {
      headings.push(trimmed)
      continue
    }
    const [bullet, box, mark] = BULLET.exec(`${trimmed} `)! // the space lets a bullet with nothing after it match
    const line = trimmed.slice(bullet.length).trim()
    if (!line) continue
    const done = box?.toLowerCase() === 'x' || (mark !== undefined && mark !== '☐')

    const indent = indentOf(raw)
    const parent = tasks.at(-1)
    if (parent && indent > parentIndent) {
      const checklist = [...parent.checklist, { text: line, done }]
      // One that doesn't fit becomes its own task rather than being lost.
      if ((describeTask({ ...parent, checklist })?.length ?? 0) <= MAX_DESCRIPTION) {
        parent.checklist = checklist
        parent.source += `\n${raw}`
        continue
      }
    } else {
      parentIndent = indent
    }
    const { title, matches } = parseQuickAdd(line, { members, labels, keep: keep[line], done: done || defaultStatus === 'done', now })
    const short = shorten(title)
    tasks.push({ source: raw, line, title: short, matches, done, full: short === title ? null : title.slice(0, MAX_DESCRIPTION - 50), checklist: [] })
  }
  return { tasks, headings }
}

/** The tasks to create, in the list's order at the top of their columns. */
export function listedTasks(list: ListedTask[], status: Status, all: Task[]): (NewTask & { position: number })[] {
  const left: Partial<Record<Status, number>> = {}
  for (const t of list) left[statusOf(t, status)] = (left[statusOf(t, status)] ?? 0) + 1
  return list.map((t) => {
    const column = statusOf(t, status)
    left[column]! -= 1
    return {
      title: t.title,
      status: column,
      description: t.notes || describeTask(t, column === 'done'),
      ...quickAddFields(t.matches),
      position: topOf(all, column) - left[column]! * GAP,
    }
  })
}
