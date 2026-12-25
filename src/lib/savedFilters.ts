import { isFiltering } from './filters'
import { prefs } from './storage'
import { AVAILABILITY_FILTERS, CHECKLIST_FILTERS, DUE_FILTERS, PRIORITIES, STATUSES, TIME_FILTERS, UNASSIGNED, UNLABELLED, type Filters } from './types'

export interface SavedFilter {
  name: string
  filters: Filters
}

export const MAX_SAVED_FILTERS = 8
export const MAX_SAVED_NAME = 40
const key = (workspaceId: string) => 'stride-saved-filters:' + workspaceId

const object = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const strings = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string')
const allowed = <T extends string>(v: unknown, values: readonly T[]): v is T[] =>
  strings(v) && v.every((x) => values.some((value) => value === x))

function readFilters(v: unknown): Filters | null {
  if (!object(v) || typeof v.search !== 'string' || !allowed(v.statuses, STATUSES) ||
      !allowed(v.due, DUE_FILTERS) || !allowed(v.priorities, PRIORITIES) ||
      !strings(v.labelIds) || !strings(v.memberIds)) return null
  // Older presets have no constraint on these newer facets.
  const availability = v.availability === undefined ? [] : v.availability
  const checklist = v.checklist === undefined ? [] : v.checklist
  const time = v.time === undefined ? [] : v.time
  if (!allowed(availability, AVAILABILITY_FILTERS) || !allowed(checklist, CHECKLIST_FILTERS) || !allowed(time, TIME_FILTERS)) return null
  return { search: v.search, statuses: [...new Set(v.statuses)], availability: [...new Set(availability)], checklist: [...new Set(checklist)], time: [...new Set(time)], due: [...new Set(v.due)],
    priorities: [...new Set(v.priorities)], labelIds: [...new Set(v.labelIds)], memberIds: [...new Set(v.memberIds)] }
}

/** Ignore unavailable or malformed preferences rather than break the board on reload. */
export function parseSavedFilters(raw: string | null): SavedFilter[] {
  if (!raw) return []
  try {
    const value: unknown = JSON.parse(raw)
    if (!Array.isArray(value)) return []
    const saved: SavedFilter[] = []
    for (const entry of value) {
      if (saved.length >= MAX_SAVED_FILTERS) break
      if (!object(entry) || typeof entry.name !== 'string') continue
      const name = entry.name.trim()
      if (!name || name.length > MAX_SAVED_NAME || saved.some((s) => s.name.toLowerCase() === name.toLowerCase())) continue
      const filters = readFilters(entry.filters)
      if (filters && isFiltering(filters)) saved.push({ name, filters })
    }
    return saved
  } catch {
    return []
  }
}

/** A deleted label or person must never quietly broaden a saved search. */
export function savedFilterAvailable(f: Filters, memberIds: string[], labelIds: string[]): boolean {
  return f.memberIds.every((id) => id === UNASSIGNED || memberIds.includes(id)) &&
    f.labelIds.every((id) => id === UNLABELLED || labelIds.includes(id))
}

export function sameFilters(a: Filters, b: Filters): boolean {
  const same = (x: string[], y: string[]) => x.length === y.length && x.every((v) => y.includes(v))
  return a.search === b.search && same(a.statuses, b.statuses) && same(a.availability, b.availability) && same(a.checklist, b.checklist) && same(a.time, b.time) && same(a.due, b.due) &&
    same(a.priorities, b.priorities) && same(a.labelIds, b.labelIds) && same(a.memberIds, b.memberIds)
}

export const readSavedFilters = (workspaceId: string) => parseSavedFilters(prefs.get(key(workspaceId)))
export const writeSavedFilters = (workspaceId: string, filters: SavedFilter[]) =>
  prefs.set(key(workspaceId), filters.length ? JSON.stringify(filters) : null)
