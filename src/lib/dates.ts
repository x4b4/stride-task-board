import { addDays, differenceInCalendarDays, format, formatDistanceToNowStrict, isSameYear, parseISO } from 'date-fns'
import type { Status } from './types'

export type DueState = 'overdue' | 'today' | 'soon' | 'later' | 'done'

/** Due dates are calendar dates (no time), compared in the viewer's local timezone. */
export function getDueState(due: string, status: Status, now = new Date()): DueState {
  if (status === 'done') return 'done'
  const diff = differenceInCalendarDays(parseISO(due), now)
  if (diff < 0) return 'overdue'
  if (diff === 0) return 'today'
  if (diff <= 2) return 'soon'
  return 'later'
}

export function formatDue(due: string, now = new Date()): string {
  const date = parseISO(due)
  const diff = differenceInCalendarDays(date, now)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Tomorrow'
  if (diff === -1) return 'Yesterday'
  // In December, next month needs no year.
  return format(date, isSameYear(date, now) || Math.abs(diff) < 180 ? 'MMM d' : 'MMM d, yyyy')
}

export function timeAgo(iso: string): string {
  const seconds = (Date.now() - new Date(iso).getTime()) / 1000
  if (seconds < 45) return 'just now'
  return `${formatDistanceToNowStrict(new Date(iso))} ago`
}

export function todayISO(): string {
  return format(new Date(), 'yyyy-MM-dd')
}

/** The date this many days from today, as stored on a task. */
export const inDays = (n: number) => format(addDays(new Date(), n), 'yyyy-MM-dd')
