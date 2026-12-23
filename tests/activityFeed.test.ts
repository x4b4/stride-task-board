import { describe, expect, it } from 'vitest'
import { activityFeed } from '../src/lib/activityFeed'
import type { Activity, Comment } from '../src/lib/types'

const at = (n: number) => '2026-12-22T12:00:0' + n + 'Z'
const update = (n: number): Activity => ({ id: 'u' + n, task_id: 'task', kind: 'title_changed', meta: {}, created_at: at(n) })
const comment = (n: number): Comment => ({ id: 'c' + n, task_id: 'task', body: 'Comment', created_at: at(n) })

describe('compact activity feed', () => {
  it('keeps all comments and the latest three updates in chronological order', () => {
    const updates = [update(5), update(1), update(4), update(3), update(2)]
    const comments = [comment(6), comment(1), comment(4)]
    const feed = activityFeed(updates, comments)
    expect(feed.earlierCount).toBe(2)
    expect(feed.items.map((i) => i.item.id)).toEqual(['c1', 'u3', 'u4', 'c4', 'u5', 'c6'])
    expect(updates[0].id).toBe('u5')
  })
  it('shows every item when expanded and preserves the same earlier count', () => {
    const feed = activityFeed([update(4), update(2), update(3), update(1)], [comment(2)], true)
    expect(feed.earlierCount).toBe(1)
    expect(feed.items.map((i) => i.item.id)).toEqual(['u1', 'u2', 'c2', 'u3', 'u4'])
  })
  it('needs no disclosure for short or empty histories', () => {
    expect(activityFeed([], [comment(1)]).items).toHaveLength(1)
    expect(activityFeed([update(1), update(2), update(3)], []).earlierCount).toBe(0)
    expect(activityFeed([], []).earlierCount).toBe(0)
  })
})
