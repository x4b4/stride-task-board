import { addDays, format, isValid, isWeekend, parseISO } from 'date-fns'
import { parseEstimate } from './duration'
import { findExactName } from './nameList'
import { PRIORITIES, type Label, type Priority, type Repeat, type TeamMember } from './types'

/** Something recognized in quick add text. `raw` is what was typed, so it can be put back in the title. */
export type QuickAddMatch = { raw: string } & (
  | { kind: 'due'; date: string }
  /** `date` is the first one, when the words say it: “every friday”, but not “every month”. */
  | { kind: 'repeat'; repeat: Repeat; date?: string }
  | { kind: 'priority'; priority: Priority }
  | { kind: 'estimate'; minutes: number }
  | { kind: 'label'; label: Label }
  | { kind: 'member'; member: TeamMember }
)

export interface QuickAddResult {
  title: string
  matches: QuickAddMatch[]
}

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const MONTH = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)'
const DAY = '\\d{1,2}(?:st|nd|rd|th)?'
const ISO_DATE = '\\d{4}-\\d{2}-\\d{2}'
const ON_DATE = `(?:this\\s+)?(?:${WEEKDAYS.join('|')})|${MONTH}\\s+${DAY}|${DAY}\\s+${MONTH}|${ISO_DATE}`
const FROM_NOW = 'today|tomorrow|next\\s+week|in\\s+(?:\\d{1,2}|an?)\\s+(?:days?|weeks?)'
// Only at the end, so “Prepare Monday report” keeps its Monday. “On” goes with a date but not with
// “today”, so “Carry on tomorrow” keeps it.
const DUE = new RegExp(`(?:^|\\s)((?:(?:due|by)\\s+)*(?:on\\s+(?=${ON_DATE}))?(${ON_DATE}|${FROM_NOW}))$`, 'i')
const EVERY = new RegExp(`(?:^|\\s)(every\\s+(?:(day|weekday|week|month)|((?:2|two)\\s+weeks|other\\s+week)|(other\\s+)?(${WEEKDAYS.join('|')})))$`, 'i')
// “Plan for tomorrow” and “Pick one of every friday” would read wrong without their last words.
const NEEDS_NEXT_WORD = /(?:^|\s)(?:for|from|until|till|before|after|since|of|the|every|each|last|next|and|or|to|through|vs)$/i

function readDate(phrase: string, now: Date): Date | null {
  const text = phrase.toLowerCase().replace(/\s+/g, ' ')
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    const date = parseISO(text)
    // An explicit date stays in that year, even when overdue. Reject rollover and year zero.
    return isValid(date) && format(date, 'yyyy-MM-dd') === text ? date : null
  }
  if (text === 'today') return now
  if (text === 'tomorrow') return addDays(now, 1)
  if (text === 'next week') return addDays(now, 7)
  const ahead = /^in (\d+|an?) (day|week)/.exec(text)
  if (ahead) return addDays(now, (Number(ahead[1]) || (ahead[1].startsWith('a') ? 1 : 0)) * (ahead[2] === 'week' ? 7 : 1))
  const weekday = WEEKDAYS.indexOf(text.replace('this ', ''))
  // Always ahead: on a Friday, “friday” is next week's. Today has its own word.
  if (weekday >= 0) return addDays(now, (weekday - now.getDay() + 6) % 7 + 1)

  const month = MONTHS.indexOf(/[a-z]{3}/.exec(text.replace(/\d+(st|nd|rd|th)?/, ''))?.[0] ?? '')
  const day = Number(/\d+/.exec(text)?.[0])
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  // The next time that date comes round. February 29 can be up to eight years away.
  for (let year = now.getFullYear(); year <= now.getFullYear() + 8; year++) {
    const date = new Date(year, month, day)
    if (isValid(date) && date.getMonth() === month && date.getDate() === day && date >= today) return date
  }
  return null
}

function readRepeat([, , plain, fortnight, other, weekday]: RegExpExecArray, now: Date): { repeat: Repeat; date?: string } {
  const on = (date: Date) => format(date, 'yyyy-MM-dd')
  if (weekday) return { repeat: other ? '2 weeks' : 'week', date: on(readDate(weekday, now)!) }
  if (fortnight) return { repeat: '2 weeks' }
  const repeat = plain.toLowerCase() as Repeat
  if (repeat === 'day') return { repeat, date: on(now) }
  if (repeat !== 'weekday') return { repeat }
  let first = now
  while (isWeekend(first)) first = addDays(first, 1)
  return { repeat, date: on(first) }
}

export const slug = (name: string) => name.toLowerCase().replace(/[\s_-]+/g, '')

/** An exact name wins, then a person's first name, then the only name that starts that way. */
export function findByName<T extends { name: string }>(items: T[], typed: string): T | undefined {
  const want = slug(typed)
  const only = (list: T[]) => (list.length === 1 ? list[0] : undefined)
  return (
    only(items.filter((i) => slug(i.name) === want)) ??
    only(items.filter((i) => i.name.trim().split(/\s+/)[0].toLowerCase() === want)) ??
    (want.length >= 2 ? only(items.filter((i) => slug(i.name).startsWith(want))) : undefined)
  )
}

interface Word {
  raw: string
  quotedName?: string
  literal?: boolean
}

/** Only @ and # introduce quoted names. Ordinary prose keeps its existing token behavior. */
export function markedWords(text: string): { words: Word[]; unfinished: boolean } {
  const words: Word[] = []
  const value = text.trim()
  let i = 0
  while (i < value.length) {
    if (/\s/.test(value[i])) { i++; continue }
    const start = i
    const opening = value[i + 1]
    if ((value[i] === '@' || value[i] === '#') && (opening === '"' || opening === '“')) {
      const closing = opening === '"' ? '"' : '”'
      let name = ''
      let closed = false
      i += 2
      while (i < value.length) {
        const c = value[i++]
        if (c === '\\' && (value[i] === closing || value[i] === '\\')) {
          name += value[i++]
        } else if (c === closing) {
          if (value[i] === closing) name += value[i++]
          else { closed = true; break }
        } else name += c
      }
      if (!closed) {
        // The rest is still being typed, not a set of hidden dates or tags.
        words.push({ raw: value.slice(start), literal: true })
        return { words, unfinished: true }
      }
      if (i === value.length || /\s/.test(value[i])) {
        words.push({ raw: value.slice(start, i), quotedName: name })
        continue
      }
      // A suffix attached to the closing quote is not a recognized directive.
      while (i < value.length && !/\s/.test(value[i])) i++
      words.push({ raw: value.slice(start, i), literal: true })
      continue
    }
    while (i < value.length && !/\s/.test(value[i])) i++
    words.push({ raw: value.slice(start, i) })
  }
  return { words, unfinished: false }
}

/**
 * Reads “Fix login #bug @mia !high friday” into a title and the task's fields.
 * Anything it doesn't recognize, or that's listed in `keep`, stays in the title. So does a repeat on a task that's
 * already `done`, which would never come back.
 */
export function parseQuickAdd(
  text: string,
  { members, labels, keep = [], done = false, now = new Date() }: { members: TeamMember[]; labels: Label[]; keep?: string[]; done?: boolean; now?: Date },
): QuickAddResult {
  const matches: QuickAddMatch[] = []
  const tokens = markedWords(text)
  const words = tokens.words.filter(({ raw: word, quotedName, literal }) => {
    if (literal || keep.includes(word)) return true
    const name = quotedName ?? word.slice(1)
    if (word[0] === '!') {
      const priority = PRIORITIES.find((p) => p === name.toLowerCase())
      // One priority per task: the first counts and a second stays visible.
      if (!priority || matches.some((m) => m.kind === 'priority')) return true
      matches.push({ kind: 'priority', raw: word, priority })
      return false
    }
    if (word[0] === '~') {
      const minutes = parseEstimate(name)
      if (!minutes || matches.some((m) => m.kind === 'estimate')) return true
      matches.push({ kind: 'estimate', raw: word, minutes })
      return false
    }
    if (word[0] === '#') {
      const label = quotedName === undefined ? findByName(labels, name) : findExactName(labels, name)
      if (!label) return true
      if (!matches.some((m) => m.kind === 'label' && m.label.id === label.id)) matches.push({ kind: 'label', raw: word, label })
      return false
    }
    if (word[0] === '@') {
      const member = quotedName === undefined ? findByName(members, name) : findExactName(members, name)
      if (!member) return true
      if (!matches.some((m) => m.kind === 'member' && m.member.id === member.id)) matches.push({ kind: 'member', raw: word, member })
      return false
    }
    return true
  })

  let title = words.map(word => word.raw).join(' ')
  const takeRepeat = () => {
    const every = done || tokens.unfinished ? null : EVERY.exec(title)
    const rest = every && !keep.includes(every[1]) ? title.slice(0, every.index).trim() : ''
    if (!every || !rest || NEEDS_NEXT_WORD.test(rest)) return
    title = rest
    matches.unshift({ kind: 'repeat', raw: every[1], ...readRepeat(every, now) })
  }
  takeRepeat()
  // A repeat phrase left in the title cannot be mistaken for an ordinary due date.
  const due = tokens.unfinished || EVERY.test(title) ? null : DUE.exec(title)
  if (due && !keep.includes(due[1])) {
    const rest = title.slice(0, due.index).trim()
    // Two bare dates or a date range are ambiguous. A due/by/on prefix makes the intent explicit.
    const bareIso = /^\d{4}-\d{2}-\d{2}$/.test(due[1])
    const range = bareIso && /(?:\d{4}-\d{2}-\d{2}|[-–—])$/.test(rest)
    const date = rest && !range && !NEEDS_NEXT_WORD.test(rest) ? readDate(due[2], now) : null
    if (date) {
      title = rest
      matches.unshift({ kind: 'due', raw: due[1], date: format(date, 'yyyy-MM-dd') })
      // “Pay rent every month on Jan 1”, as well as “Pay rent Jan 1 every month”.
      if (!matches.some((m) => m.kind === 'repeat')) takeRepeat()
    }
  }
  // “#bug” alone is a title, not an empty task with a label.
  return title ? { title, matches } : { title: text.trim(), matches: [] }
}

/** Minutes the text said the task takes. */
export const quickAddEstimate = (matches: QuickAddMatch[]) => matches.find((m) => m.kind === 'estimate')?.minutes

/** How often the text said the task comes back. */
export const quickAddRepeat = (matches: QuickAddMatch[]) => matches.find((m) => m.kind === 'repeat')?.repeat

/** The matches as fields for a new task. The estimate and repeat go in its description, so they aren't here. */
export function quickAddFields(matches: QuickAddMatch[]) {
  return {
    due_date: (matches.find((m) => m.kind === 'due') ?? matches.find((m) => m.kind === 'repeat'))?.date ?? null,
    priority: matches.find((m) => m.kind === 'priority')?.priority ?? ('normal' as const),
    label_ids: matches.flatMap((m) => (m.kind === 'label' ? [m.label.id] : [])),
    assignee_ids: matches.flatMap((m) => (m.kind === 'member' ? [m.member.id] : [])),
  }
}
