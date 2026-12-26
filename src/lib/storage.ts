const failedWrites = new Map<string, number>()

/** localStorage that never throws: some private modes block it, and preferences aren't worth crashing for. */
export const prefs = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  },
  set(key: string, value: string | null) {
    try {
      if (value === null) localStorage.removeItem(key)
      else localStorage.setItem(key, value)
    } catch {
      // A newer in-memory preference must also stop an old board Undo.
      failedWrites.set(key, (failedWrites.get(key) ?? 0) + 1)
    }
  },
}

export const VIEW_KEY = 'stride-view'
/** Set to 'hidden' when the sidebar is folded away on a wide screen. */
export const SIDEBAR_KEY = 'stride-sidebar'
/** Set to 'week' when the calendar shows one week. */
export const CALENDAR_KEY = 'stride-calendar'
/** Set to 'small' when board cards are small. */
export const CARDS_KEY = 'stride-cards'
/** What the board's rows go by. Not set without rows. */
export const ROWS_KEY = 'stride-rows'
/** Set to 'off' when the focus timer ends silently. */
export const SOUND_KEY = 'stride-focus-sound'
export const SORT_KEY = 'stride-sort'
export const GROUP_KEY = 'stride-group'
export const BOARD_NAME_KEY = 'stride-board-name'
export const DEFAULT_BOARD_NAME = 'Product Board'

export const savedFiltersKey = (workspaceId: string) => 'stride-saved-filters:' + workspaceId
export const columnLimitsKey = (workspaceId: string) => 'stride-column-limits:' + workspaceId
export const foldedColumnsKey = (workspaceId: string) => 'stride-folded-columns:' + workspaceId

/** A board replacement must not overwrite settings changed in this or another tab. */
export function guardBoardPreferences(workspaceId: string | null): () => boolean {
  const keys = [BOARD_NAME_KEY, ...(workspaceId ? [savedFiltersKey(workspaceId), columnLimitsKey(workspaceId), foldedColumnsKey(workspaceId)] : [])]
  const read = (key: string) => {
    try {
      return localStorage.getItem(key)
    } catch {
      return undefined
    }
  }
  const snapshot = keys.map((key) => ({ key, value: read(key), failures: failedWrites.get(key) ?? 0 }))
  return () => snapshot.every(({ key, value, failures }) => read(key) === value && (failedWrites.get(key) ?? 0) === failures)
}
