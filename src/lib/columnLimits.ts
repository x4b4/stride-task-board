import { prefs } from './storage'
import { STATUSES, type Status } from './types'

/** How many tasks a column should hold at most. Finished work isn't limited. */
export type ColumnLimits = Partial<Record<Status, number>>

export const MAX_LIMIT = 99
const key = (workspaceId: string) => 'stride-column-limits:' + workspaceId

const valid = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= MAX_LIMIT

/** What was typed, as a limit. Empty, zero or anything else means no limit. */
export function parseLimit(text: string): number | undefined {
  const n = text.trim() === '' ? NaN : Number(text)
  return valid(n) ? n : undefined
}

/** Ignore damaged preferences rather than break the board on reload. */
export function parseColumnLimits(raw: string | null): ColumnLimits {
  try {
    const value: unknown = JSON.parse(raw ?? '{}')
    if (typeof value !== 'object' || value === null) return {}
    const saved = value as Record<string, unknown>
    return Object.fromEntries(STATUSES.filter((s) => s !== 'done' && valid(saved[s])).map((s) => [s, saved[s]]))
  } catch {
    return {}
  }
}

export const readColumnLimits = (workspaceId: string) => parseColumnLimits(prefs.get(key(workspaceId)))
export const writeColumnLimits = (workspaceId: string, limits: ColumnLimits) =>
  prefs.set(key(workspaceId), Object.values(limits).some(valid) ? JSON.stringify(limits) : null)
