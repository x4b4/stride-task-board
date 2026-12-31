import { describe, expect, it, vi } from 'vitest'
import { createCommentDraftStore } from '../src/lib/commentDrafts'

describe('comment drafts', () => {
  it('retains new typing when an older post finishes, including edits back to the same text', () => {
    const store = createCommentDraftStore()
    store.edit('a', 'Original')
    const first = store.start('a')!
    store.edit('a', 'Next')
    store.finish('a', first, true)
    expect(store.get('a')).toMatchObject({ body: 'Next', pending: null })
    const second = store.start('a')!
    store.edit('a', 'Different')
    store.edit('a', 'Next')
    store.finish('a', second, true)
    expect(store.get('a').body).toBe('Next')
  })

  it('keeps one pending post per task across observers, and clears exactly the sent draft', () => {
    const store = createCommentDraftStore()
    const notify = vi.fn(), stop = store.subscribe(notify)
    store.edit('a', '  Send this  ')
    const post = store.start('a')!
    expect(post.body).toBe('Send this')
    expect(store.get('a').pending).toBe(post)
    expect(store.start('a')).toBeNull()
    stop()
    store.edit('b', 'Other task')
    const next = vi.fn()
    store.subscribe(next)
    store.finish('a', post, true)
    expect(store.get('a')).toMatchObject({ body: '', pending: null })
    expect(store.get('b').body).toBe('Other task')
    expect(next).toHaveBeenCalledOnce()
    expect(notify).toHaveBeenCalledTimes(2)
  })

  it('preserves a failed draft and ignores an old completion after a retry starts', () => {
    const store = createCommentDraftStore()
    store.edit('a', 'Unsent')
    const first = store.start('a')!
    store.finish('a', first, false)
    expect(store.get('a')).toMatchObject({ body: 'Unsent', pending: null })
    const retry = store.start('a')!
    store.finish('a', first, true)
    expect(store.get('a').pending).toBe(retry)
    store.finish('a', retry, true)
    expect(store.get('a').body).toBe('')
    expect(store.start('a')).toBeNull()
  })
})
