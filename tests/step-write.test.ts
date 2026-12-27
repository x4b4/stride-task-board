import { beforeEach, describe, expect, it, vi } from 'vitest'
import { supabaseApi } from '../src/lib/supabaseApi'
import type { Task } from '../src/lib/types'

const client = vi.hoisted(() => {
  const query = {
    update: vi.fn(),
    eq: vi.fn(),
    is: vi.fn(),
    select: vi.fn(),
    single: vi.fn(),
  }
  return { from: vi.fn(), query }
})
vi.mock('../src/lib/supabase', () => ({ supabase: { from: client.from } }))

const previous: Task = {
  id: 'parent', user_id: 'synthetic', title: 'Parent', status: 'todo', priority: 'normal',
  description: '- [ ] First', due_date: null, position: 0, created_at: '', updated_at: '',
  assignee_ids: [], label_ids: [], comment_count: 0,
}

beforeEach(() => {
  vi.resetAllMocks()
  client.from.mockReturnValue(client.query)
  for (const method of [client.query.update, client.query.eq, client.query.is, client.query.select]) method.mockReturnValue(client.query)
  client.query.single.mockResolvedValue({ data: { id: previous.id }, error: null })
})

describe('guarded description writes', () => {
  it('compares and acknowledges the exact parent row before resolving a move', async () => {
    await supabaseApi.updateTask(previous.id, { description: null }, previous, true)
    expect(client.from).toHaveBeenCalledWith('tasks')
    expect(client.query.update).toHaveBeenCalledWith({ description: null })
    expect(client.query.eq.mock.calls).toEqual([['id', previous.id], ['description', previous.description]])
    expect(client.query.select).toHaveBeenCalledWith('id')
    expect(client.query.single).toHaveBeenCalledOnce()
  })

  it('compares a null description when restoring the only step', async () => {
    await supabaseApi.updateTask(previous.id, { description: previous.description }, { ...previous, description: null }, true)
    expect(client.query.is).toHaveBeenCalledWith('description', null)
    expect(client.query.select).toHaveBeenCalledWith('id')
  })

  it('rejects an absent or changed parent rather than acknowledging the move', async () => {
    client.query.single.mockResolvedValue({ data: null, error: { code: 'PGRST116', message: 'No rows' } })
    await expect(supabaseApi.updateTask(previous.id, { description: null }, previous, true)).rejects.toThrow('The checklist has changed.')
  })

  it('retains the existing API error behavior on a rejected write', async () => {
    client.query.single.mockResolvedValue({ data: null, error: { code: '42501', message: 'denied' } })
    await expect(supabaseApi.updateTask(previous.id, { description: null }, previous, true)).rejects.toThrow('You don’t have permission')
  })

  it('does not change ordinary task updates', async () => {
    client.query.eq.mockResolvedValue({ data: null, error: null })
    await supabaseApi.updateTask(previous.id, { title: 'Edited' }, previous)
    expect(client.query.eq.mock.calls).toEqual([['id', previous.id]])
    expect(client.query.select).not.toHaveBeenCalled()
    expect(client.query.single).not.toHaveBeenCalled()
  })
})
