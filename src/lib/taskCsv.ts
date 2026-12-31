import { exportDescription, parseDescription } from './checklist'
import { PRIORITY_META, STATUS_META } from './constants'
import { joinNames } from './nameList'
import type { Label, Task, TeamMember } from './types'

/** Quote each cell, including multiline content, and prevent spreadsheet formula execution. */
function cell(value: string): string {
  const safe = /^[\t\r\n]|^[\s\uFEFF]*[=+\-@＝＋－＠]/u.test(value) ? "'" + value : value
  return '"' + safe.replaceAll('"', '""') + '"'
}

/** Rows as CSV text, column names first. */
export const csvRows = (rows: string[][]) => rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n'

/** A portable snapshot of matching tasks, not a restorable workspace backup. `all` counts dependencies outside the export. */
export function tasksCsv(tasks: Task[], members: TeamMember[], labels: Label[], all = tasks, { includeTime = false } = {}): string {
  const titles = new Map(tasks.map((t) => [t.id, t.title]))
  const known = new Set(all.map((t) => t.id))
  const memberNames = new Map(members.map((m) => [m.id, m.name]))
  const labelNames = new Map(labels.map((l) => [l.id, l.name]))
  const names = (ids: string[], map: Map<string, string>) => joinNames(ids.map((id) => map.get(id) ?? '').filter(Boolean))
  const rows = [
    ['Title', 'Status', 'Priority', 'Due date', 'Assignees', 'Labels', 'Description', 'Comment count', ...(includeTime ? ['Estimated minutes', 'Logged minutes'] : [])],
    ...[...new Map(tasks.map((t) => [t.id, t])).values()].map((t) => {
      const row = [
        t.title, STATUS_META[t.status].label, PRIORITY_META[t.priority].label, t.due_date ?? '',
        names(t.assignee_ids, memberNames), names(t.label_ids, labelNames), exportDescription(t.description, titles, known), String(t.comment_count),
      ]
      if (includeTime) {
        const { estimate, spent } = parseDescription(t.description)
        row.push(estimate === undefined ? '' : String(estimate), spent === undefined ? '' : String(spent))
      }
      return row
    }),
  ]
  return '\uFEFF' + csvRows(rows)
}
