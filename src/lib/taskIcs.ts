import { withoutIds } from './checklist'
import type { Task } from './types'

/** Unfinished tasks with a due date: the ones a calendar can hold. */
export const forCalendar = (tasks: Task[]) => tasks.filter((t) => t.due_date && t.status !== 'done')

const escape = (text: string) => text.replace(/\r\n?/g, '\n').replace(/[\\;,]/g, '\\$&').replaceAll('\n', '\\n')

/** Lines may hold 75 bytes. Longer ones continue after a space, without splitting a character. */
function fold(line: string): string {
  const encoder = new TextEncoder()
  let out = ''
  let used = 0
  for (const char of line) {
    const size = encoder.encode(char).length
    if (used + size > 75) {
      out += '\r\n '
      used = 1
    }
    out += char
    used += size
  }
  return out
}

/** An iCalendar file (RFC 5545) with an all-day event per task. Steady UIDs let calendar apps update a task instead of adding it again. `all` names tasks others wait on. */
export function tasksIcs(tasks: Task[], all = tasks, now = new Date()): string {
  const titles = new Map(all.map((t) => [t.id, t.title]))
  const stamp = now.toISOString().replace(/[-:]|\.\d+/g, '')
  const events = forCalendar(tasks).flatMap((t) => {
    const notes = withoutIds(t.description, (id) => titles.get(id))
    return [
      'BEGIN:VEVENT',
      `UID:${t.id}@stride`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${t.due_date!.replaceAll('-', '')}`,
      `SUMMARY:${escape(t.title)}`,
      ...(notes ? [`DESCRIPTION:${escape(notes)}`] : []),
      'TRANSP:TRANSPARENT', // A due date doesn't make the day busy.
      'END:VEVENT',
    ]
  })
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Stride//Tasks//EN', ...events, 'END:VCALENDAR'].map((line) => fold(line) + '\r\n').join('')
}
