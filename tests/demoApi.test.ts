import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEMO_KEY, demoApi, exportDemo, importDemo } from '../src/lib/demoApi'

const store = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
})

beforeEach(async () => {
  store.clear()
  await demoApi.resetGuest()
})

const kinds = async (id: string) => (await demoApi.fetchActivity(id)).map((a) => a.kind)

describe('demo backend', () => {
  it('starts with a sample board and saves it', async () => {
    await demoApi.ensureGuest()
    expect((await demoApi.fetchTasks()).length).toBeGreaterThan(5)
    expect(store.has(DEMO_KEY)).toBe(true)
  })

  it('creates a task with defaults and logs it', async () => {
    const [ava] = await demoApi.fetchMembers()
    const t = await demoApi.createTask({ title: 'New', status: 'todo', position: 1, assignee_ids: [ava.id] })
    expect(t).toMatchObject({ priority: 'normal', due_date: null, comment_count: 0 })
    expect(await kinds(t.id)).toEqual(['created', 'assigned'])
  })

  it('logs what changed, and nothing for a plain reorder', async () => {
    const t = await demoApi.createTask({ title: 'New', status: 'todo', position: 1 })
    await demoApi.updateTask(t.id, { position: 5 }, t)
    expect(await kinds(t.id)).toEqual(['created'])
    await demoApi.updateTask(t.id, { status: 'done', priority: 'high' }, t)
    expect(await kinds(t.id)).toEqual(['created', 'status_changed', 'priority_changed'])
  })

  it('deletes a task with its comments and history', async () => {
    const t = await demoApi.createTask({ title: 'New', status: 'todo', position: 1 })
    await demoApi.addComment(t.id, 'Hi')
    expect((await demoApi.fetchTasks()).find((x) => x.id === t.id)?.comment_count).toBe(1)
    await demoApi.deleteTask(t.id)
    expect(await demoApi.fetchComments(t.id)).toEqual([])
    expect(await demoApi.fetchActivity(t.id)).toEqual([])
    await expect(demoApi.addComment(t.id, 'Late')).rejects.toThrow('no longer exists')
  })

  it('takes a removed member and label off every task', async () => {
    const [member] = await demoApi.fetchMembers()
    const [label] = await demoApi.fetchLabels()
    await demoApi.deleteMember(member.id)
    await demoApi.deleteLabel(label.id)
    for (const t of await demoApi.fetchTasks()) {
      expect(t.assignee_ids).not.toContain(member.id)
      expect(t.label_ids).not.toContain(label.id)
    }
  })

  it('rejects a duplicate label name', async () => {
    await expect(demoApi.createLabel({ name: 'Bug', color: '#000000' })).rejects.toThrow('already taken')
  })

  it('recovers from corrupt saved data', async () => {
    store.set(DEMO_KEY, '{nope')
    expect((await demoApi.fetchTasks()).length).toBeGreaterThan(0)
  })

  it('renames people and labels, but not to a label name in use', async () => {
    const [bug, feature] = await demoApi.fetchLabels()
    await demoApi.updateLabel(bug.id, { name: 'Defect', color: '#112233' })
    expect((await demoApi.fetchLabels())[0]).toMatchObject({ id: bug.id, name: 'Defect', color: '#112233' })
    await expect(demoApi.updateLabel(bug.id, { name: feature.name, color: '#112233' })).rejects.toThrow('already taken')
  })

  it('restores exactly what it backed up', async () => {
    const [t] = await demoApi.fetchTasks()
    await demoApi.addComment(t.id, 'Keep me')
    const saved = exportDemo()
    const before = store.get(DEMO_KEY)
    await demoApi.resetGuest()
    importDemo(saved)
    expect(store.get(DEMO_KEY)).toBe(before)
  })

  it.each([
    ['not JSON', () => 'hello'],
    ['another app', () => '{"tasks":[]}'],
    ['null', () => 'null'],
    ['bad status', (s: string) => s.replace('"in_review"', '"nope"')],
    ['bad color', (s: string) => s.replace(/"#[0-9A-F]{6}"/i, '"red;x"')],
    ['orphan comment', (s: string) => s.replace(/("task_id": ")[^"]+/, '$1gone')],
  ])('refuses a bad backup and changes nothing: %s', async (_name, spoil) => {
    await demoApi.ensureGuest()
    const before = store.get(DEMO_KEY)
    expect(() => importDemo(spoil(exportDemo()))).toThrow()
    expect(store.get(DEMO_KEY)).toBe(before)
  })
})
