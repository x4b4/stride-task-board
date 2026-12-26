import { foldedColumnsKey, prefs } from './storage'
import { STATUSES, type Status } from './types'


/** Ignore damaged preferences rather than break the board on reload. */
export function parseFoldedColumns(raw: string | null): Status[] {
  try {
    const saved: unknown = JSON.parse(raw ?? '[]')
    return Array.isArray(saved) ? STATUSES.filter((s) => saved.includes(s)) : []
  } catch {
    return []
  }
}

export const readFoldedColumns = (workspaceId: string) => parseFoldedColumns(prefs.get(foldedColumnsKey(workspaceId)))
export const writeFoldedColumns = (workspaceId: string, folded: readonly Status[]) =>
  prefs.set(foldedColumnsKey(workspaceId), folded.length ? JSON.stringify(folded) : null)
