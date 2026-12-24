import { describe, expect, it } from 'vitest'
import { taskBookmark, taskFromHash, taskHash } from '../src/lib/taskLink'

describe('task links', () => {
  it('reads back any id', () => {
    for (const id of ['4f1c-22', 'id-m1x_9', 'a b/c#d%']) expect(taskFromHash(taskHash(id))).toBe(id)
  })
  it('makes a bookmark to the chosen task on the same path and keeps only demo mode', () => {
    const base = 'https://example.com/stride/'
    expect(taskBookmark(base + '?demo&unrelated=private#task=old', 'a b/c#d%')).toBe(base + '?demo#task=a%20b%2Fc%23d%25')
    expect(taskBookmark(base + '?other=value#task=old', 'new')).toBe(base + '#task=new')
    expect(taskBookmark('https://fake:password@example.com/stride/', 'new')).toBe(base + '#task=new')
    expect(taskFromHash(new URL(taskBookmark(base + '?demo=1', 'new')).hash)).toBe('new')
  })
  it('ignores other addresses', () => {
    for (const hash of ['', '#', '#task', '#task=', '#other=1', '#task=%E0%A4%A']) expect(taskFromHash(hash)).toBeNull()
  })
})
