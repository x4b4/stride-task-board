import { describe, expect, it } from 'vitest'
import { dropPatch, NOBODY } from '../src/lib/dropOn'
import type { Task } from '../src/lib/types'

const task = { id: 't', assignee_ids: ['ava'], label_ids: ['bug'] } as unknown as Task

describe('dropping a card on the sidebar', () => {
  it('adds the person or label beside the ones it has', () => {
    expect(dropPatch(task, 'person:leo')).toEqual({ assignee_ids: ['ava', 'leo'] })
    expect(dropPatch(task, 'label:design')).toEqual({ label_ids: ['bug', 'design'] })
  })
  it('takes everyone off for Nobody', () => {
    expect(dropPatch(task, NOBODY)).toEqual({ assignee_ids: [] })
    expect(dropPatch({ ...task, assignee_ids: [] }, NOBODY)).toBeNull()
  })
  it('does nothing where the task already is, or without a task', () => {
    expect(dropPatch(task, 'person:ava')).toBeNull()
    expect(dropPatch(task, 'label:bug')).toBeNull()
    expect(dropPatch(null, 'person:leo')).toBeNull()
    expect(dropPatch(task, undefined)).toBeNull()
  })
})
