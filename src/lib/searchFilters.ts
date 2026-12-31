import { AVAILABILITY_LABELS, CHECKLIST_LABELS, DUE_META, LOGGED_LABELS, PRIORITY_META, STATUS_META, TIME_LABELS } from './constants'
import { findExactName } from './nameList'
import { findByName, markedWords, slug } from './quickAdd'
import { normalizeSearch } from './taskSearch'
import { AVAILABILITY_FILTERS, CHECKLIST_FILTERS, DUE_FILTERS, LOGGED_FILTERS, PRIORITIES, STATUSES, TIME_FILTERS, UNASSIGNED, UNLABELLED, type Filters, type Label, type TeamMember } from './types'

export interface FilterOption {
  facet: 'memberIds' | 'labelIds' | 'priorities' | 'due' | 'statuses' | 'availability' | 'checklist' | 'time' | 'logged'
  id: string
  name: string
  /** The heading it's under in the Filter menu. */
  group: string
}
/** Filters that fit the end of a search, and the words before it. */
export interface Suggestions { options: FilterOption[]; rest: string; /** Typed with @, # or !, so it isn't a word to search for. */ marked: boolean }
type People = { members: TeamMember[]; labels: Label[] }

const MARKS: Record<string, FilterOption['facet']> = { '@': 'memberIds', '#': 'labelIds', '!': 'priorities' }
const MOST = 5

const allOptions = ({ members, labels }: People): FilterOption[] => [
  ...members.map((m) => ({ facet: 'memberIds' as const, id: m.id, name: m.name, group: 'Assignee' })),
  { facet: 'memberIds', id: UNASSIGNED, name: 'Nobody', group: 'Assignee' },
  ...labels.map((l) => ({ facet: 'labelIds' as const, id: l.id, name: l.name, group: 'Label' })),
  { facet: 'labelIds', id: UNLABELLED, name: 'No label', group: 'Label' },
  ...DUE_FILTERS.map((d) => ({ facet: 'due' as const, id: d, name: DUE_META[d].label, group: 'Due' })),
  ...STATUSES.map((s) => ({ facet: 'statuses' as const, id: s, name: STATUS_META[s].label, group: 'Status' })),
  ...PRIORITIES.map((p) => ({ facet: 'priorities' as const, id: p, name: PRIORITY_META[p].label, group: 'Priority' })),
  ...AVAILABILITY_FILTERS.map((a) => ({ facet: 'availability' as const, id: a, name: AVAILABILITY_LABELS[a], group: 'Availability' })),
  ...CHECKLIST_FILTERS.map((value) => ({ facet: 'checklist' as const, id: value, name: CHECKLIST_LABELS[value], group: 'Checklist' })),
  ...TIME_FILTERS.map((value) => ({ facet: 'time' as const, id: value, name: TIME_LABELS[value], group: 'Time needed' })),
  ...LOGGED_FILTERS.map((value) => ({ facet: 'logged' as const, id: value, name: LOGGED_LABELS[value], group: 'Logged time' })),
]

/** Whether a name, or a later word in it, starts with what was typed. */
const starts = (name: string, typed: string) => ` ${normalizeSearch(name)}`.includes(` ${typed}`)

/** Filters to offer for the last words typed: “@mi”, “#bug”, “!high”, or just “mia” or “overdue”. */
export function suggestFilters(text: string, people: People): Suggestions {
  const none = { options: [], rest: text, marked: false }
  const last = markedWords(text).words.at(-1)
  // The shared scanner keeps unclosed or malformed quoted names literal, including
  // marks inside them. A closed quote must identify one exact filter, not a prefix.
  if (last?.literal) return none
  if (last?.quotedName !== undefined) {
    if (/\s$/.test(text)) return none
    const option = findExactName(allOptions(people).filter((o) => o.facet === MARKS[last.raw[0]]), last.quotedName)
    return option ? { options: [option], rest: text.slice(0, text.length - last.raw.length), marked: true } : none
  }
  const mark = /(?:^|\s)([@#!])(\S*)$/.exec(text)
  if (mark) {
    const typed = slug(mark[2])
    const options = allOptions(people).filter((o) => o.facet === MARKS[mark[1]] && (slug(o.name).startsWith(typed) || starts(o.name, typed)))
    return options.length ? { options, rest: text.slice(0, text.length - mark[2].length - 1), marked: true } : none
  }
  if (/\s$/.test(text)) return none
  // Take the whole label, including “30 minutes to 2 hours”, before a shorter suffix.
  for (const words of [5, 4, 3, 2, 1]) {
    const end = new RegExp(`(?:^|\\s)(\\S+(?:\\s+\\S+){${words - 1}})$`).exec(text)
    const typed = end && normalizeSearch(end[1])
    if (!typed || typed.length < 3) continue
    const options = allOptions(people).filter((o) => starts(o.name, typed)).slice(0, MOST)
    if (options.length) return { options, rest: text.slice(0, text.length - end[1].length), marked: false }
  }
  return none
}

/** The one filter a finished “@mia ” means. */
export function finishedFilter(text: string, people: People): (FilterOption & { rest: string }) | undefined {
  if (!/\s$/.test(text)) return
  const last = markedWords(text).words.at(-1)
  if (last?.literal) return
  if (last?.quotedName !== undefined) {
    const option = findExactName(allOptions(people).filter((o) => o.facet === MARKS[last.raw[0]]), last.quotedName)
    return option && { ...option, rest: text.slice(0, text.trimEnd().length - last.raw.length) }
  }
  const typed = /(?:^|\s)([@#!])(\S+)\s$/.exec(text)
  if (!typed) return
  const option = findByName(allOptions(people).filter((o) => o.facet === MARKS[typed[1]]), typed[2])
  return option && { ...option, rest: text.slice(0, text.length - typed[2].length - 2) }
}

/** The filters with one more chosen, and the words that named it gone from the search. */
export const withFilter = (filters: Filters, { facet, id }: Pick<FilterOption, 'facet' | 'id'>, search: string): Filters =>
  ({ ...filters, search: search.trim(), [facet]: [...new Set([...filters[facet], id])] })
