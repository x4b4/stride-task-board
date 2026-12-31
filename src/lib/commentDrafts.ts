/** Per-tab comment drafts. A post may finish after the drawer closes or the user types again. */
interface Post {
  readonly body: string
  readonly revision: number
}
interface Draft {
  readonly body: string
  readonly revision: number
  readonly pending: Post | null
}
const EMPTY: Draft = { body: '', revision: 0, pending: null }

export function createCommentDraftStore() {
  const drafts = new Map<string, Draft>()
  const listeners = new Set<() => void>()
  const get = (id: string): Draft => drafts.get(id) ?? EMPTY
  const write = (id: string, draft: Draft) => {
    if (!draft.body && !draft.pending) drafts.delete(id)
    else drafts.set(id, draft)
    listeners.forEach((notify) => notify())
  }
  return {
    get,
    subscribe(notify: () => void) {
      listeners.add(notify)
      return () => { listeners.delete(notify) }
    },
    edit(id: string, body: string) {
      const old = get(id)
      if (body !== old.body) write(id, { ...old, body, revision: old.revision + 1 })
    },
    start(id: string): Post | null {
      const old = get(id), body = old.body.trim()
      if (!body || old.pending) return null
      const post = { body, revision: old.revision }
      write(id, { ...old, pending: post })
      return post
    },
    finish(id: string, post: Post, success: boolean) {
      const old = get(id)
      if (old.pending !== post) return
      // Only clear the draft that was actually posted, never newer typing.
      const body = success && old.revision === post.revision ? '' : old.body
      write(id, { ...old, body, pending: null })
    },
  }
}
