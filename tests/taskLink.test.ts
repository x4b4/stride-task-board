import { describe, expect, it } from 'vitest'
import { taskFromHash, taskHash } from '../src/lib/taskLink'

describe('task links', () => {
  it('reads back any id', () => {
    for (const id of ['4f1c-22', 'id-m1x_9', 'a b/c#d%']) expect(taskFromHash(taskHash(id))).toBe(id)
  })
  it('ignores other addresses', () => {
    for (const hash of ['', '#', '#task', '#task=', '#other=1', '#task=%E0%A4%A']) expect(taskFromHash(hash)).toBeNull()
  })
})
