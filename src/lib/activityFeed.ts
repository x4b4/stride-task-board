import type { Activity, Comment } from './types'

type FeedItem = { kind: 'activity'; at: string; item: Activity } | { kind: 'comment'; at: string; item: Comment }
const RECENT_UPDATES = 3

/** Comments are always visible. Collapse routine older updates without losing history or order. */
export function activityFeed(activity: Activity[], comments: Comment[], showEarlier = false): { items: FeedItem[]; earlierCount: number } {
  const ordered = [...activity].sort((a, b) => a.created_at.localeCompare(b.created_at))
  const earlierCount = Math.max(0, ordered.length - RECENT_UPDATES)
  const visibleUpdates = showEarlier ? ordered : ordered.slice(earlierCount)
  const items: FeedItem[] = [
    ...visibleUpdates.map((a) => ({ kind: 'activity' as const, at: a.created_at, item: a })),
    ...comments.map((c) => ({ kind: 'comment' as const, at: c.created_at, item: c })),
  ].sort((a, b) => a.at.localeCompare(b.at))
  return { items, earlierCount }
}
