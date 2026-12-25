/** Under 100 hours, so a slip of the finger can't fill a column's total. */
export const MAX_MINUTES = 99 * 60 + 59
/** Offered as one-click choices. */
export const ESTIMATES = [15, 30, 60, 120, 240, 480]

/** Minutes as `2h`, `45m` or `1h 30m`. */
export function formatEstimate(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return [h && `${h}h`, m && `${m}m`].filter(Boolean).join(' ')
}

/** Shorter, for a total: `45m`, `2h` or `4.5h`. */
export const formatHours = (minutes: number) => (minutes < 60 ? `${minutes}m` : `${Math.round(minutes / 6) / 10}h`)

/** Reads `2h`, `1h 30m`, `1h30`, `1.5h`, `45m` or `45 min`. Undefined for anything else, or nothing at all. */
export function parseEstimate(text: string): number | undefined {
  const m = /^(?:(\d{1,2}(?:[.,]\d{1,2})?)\s*(?:h|hrs?|hours?))?\s*(?:(\d{1,4})\s*(m|mins?|minutes?)?)?$/i.exec(text.trim())
  // A bare number could be hours or minutes.
  if (!m || (!m[1] && !m[3])) return
  const minutes = Math.round(Number((m[1] ?? '0').replace(',', '.')) * 60) + Number(m[2] ?? 0)
  return minutes > 0 && minutes <= MAX_MINUTES ? minutes : undefined
}
