import { isFiltering } from './filters'
import { savedFiltersKey, prefs } from './storage'
import { AVAILABILITY_FILTERS, CHECKLIST_FILTERS, DUE_FILTERS, LOGGED_FILTERS, PRIORITIES, STATUSES, TIME_FILTERS, UNASSIGNED, UNLABELLED, type Filters } from './types'

export interface SavedFilter {
  name: string
  filters: Filters
}

export const MAX_SAVED_FILTERS = 8
export const MAX_SAVED_NAME = 40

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
  const logged = v.logged === undefined ? [] : v.logged
  if (!allowed(availability, AVAILABILITY_FILTERS) || !allowed(checklist, CHECKLIST_FILTERS) || !allowed(time, TIME_FILTERS) || !allowed(logged, LOGGED_FILTERS)) return null
  return { search: v.search, statuses: [...new Set(v.statuses)], availability: [...new Set(availability)], checklist: [...new Set(checklist)], time: [...new Set(time)], logged: [...new Set(logged)], due: [...new Set(v.due)],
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
  return a.search === b.search && same(a.statuses, b.statuses) && same(a.availability, b.availability) && same(a.checklist, b.checklist) && same(a.time, b.time) && same(a.logged, b.logged) && same(a.due, b.due) &&
    same(a.priorities, b.priorities) && same(a.labelIds, b.labelIds) && same(a.memberIds, b.memberIds)
}

export const readSavedFilters = (workspaceId: string) => parseSavedFilters(prefs.get(savedFiltersKey(workspaceId)))
export const writeSavedFilters = (workspaceId: string, filters: SavedFilter[]) =>
  prefs.set(savedFiltersKey(workspaceId), filters.length ? JSON.stringify(filters) : null)

/** Compare the saved version that was visible, not just its name. */
export const sameSavedFilter = (a: SavedFilter | undefined, b: SavedFilter): boolean =>
  !!a && a.name === b.name && sameFilters(a.filters, b.filters)

/** Add to the latest stored list rather than overwrite a list captured by an open menu. */
export function addSavedFilter(workspaceId: string, entry: SavedFilter): { saved: SavedFilter[]; added: boolean } {
  const saved = readSavedFilters(workspaceId)
  const clean = parseSavedFilters(JSON.stringify([entry]))[0]
  if (!clean || saved.length >= MAX_SAVED_FILTERS ||
      saved.some((f) => f.name.toLowerCase() === clean.name.toLowerCase())) return { saved, added: false }
  writeSavedFilters(workspaceId, [...saved, clean])
  const latest = readSavedFilters(workspaceId)
  return { saved: latest, added: latest.some((f) => sameSavedFilter(f, clean)) }
}

/** Remove only the version the user saw, preserving newer or unrelated presets. */
export function removeSavedFilter(workspaceId: string, expected: SavedFilter): { saved: SavedFilter[]; removed: boolean } {
  const saved = readSavedFilters(workspaceId)
  if (!saved.some((f) => sameSavedFilter(f, expected))) return { saved, removed: false }
  writeSavedFilters(workspaceId, saved.filter((f) => !sameSavedFilter(f, expected)))
  const latest = readSavedFilters(workspaceId)
  return { saved: latest, removed: !latest.some((f) => sameSavedFilter(f, expected)) }
}
