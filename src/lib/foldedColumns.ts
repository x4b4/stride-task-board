import { prefs } from './storage'
import { STATUSES, type Status } from './types'

const key = (workspaceId: string) => 'stride-folded-columns:' + workspaceId

/** Ignore damaged preferences rather than break the board on reload. */
export function parseFoldedColumns(raw: string | null): Status[] {
  try {
    const saved: unknown = JSON.parse(raw ?? '[]')
    return Array.isArray(saved) ? STATUSES.filter((s) => saved.includes(s)) : []
  } catch {
    return []
  }
}

export const readFoldedColumns = (workspaceId: string) => parseFoldedColumns(prefs.get(key(workspaceId)))
export const writeFoldedColumns = (workspaceId: string, folded: readonly Status[]) =>
  prefs.set(key(workspaceId), folded.length ? JSON.stringify(folded) : null)
