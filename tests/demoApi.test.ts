import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEMO_KEY, demoApi, exportDemo, importDemo, prepareDemoImport, swapDemo } from '../src/lib/demoApi'
import { isUnsaved } from '../src/lib/saving'

const store = new Map<string, string>()
let full = false
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => {
    if (full) throw new Error('QuotaExceededError')
    store.set(k, v)
  },
  removeItem: (k: string) => void store.delete(k),
})

beforeEach(async () => {
  full = false
  store.clear()
  await demoApi.resetGuest()
})

const titles = async () => (await demoApi.fetchTasks()).map((t) => t.title)
const add = (title: string) => demoApi.createTask({ title, status: 'todo', position: 1 })

describe('swapping the whole board', () => {
  it('puts the old board back exactly, once a fresh one was started', async () => {
    await add('Mine')
    const mine = exportDemo()
    const putBack = await swapDemo(() => demoApi.resetGuest())
    expect(await titles()).not.toContain('Mine')
    expect(putBack()).toBe(true)
    expect(exportDemo()).toBe(mine)
  })

  it('leaves the new board alone once it has changed', async () => {
    await add('Mine')
    const putBack = await swapDemo(() => demoApi.resetGuest())
    await add('New')
    expect(putBack()).toBe(false)
    expect(await titles()).toContain('New')
  })

  it('does not overwrite another tab after a swap failed to persist', async () => {
    await add('Mine')
    full = true
    const putBack = await swapDemo(() => demoApi.resetGuest())
    expect(isUnsaved()).toBe(true)
    full = false
    const theirs = JSON.stringify({ ...JSON.parse(store.get(DEMO_KEY)!), comments: [] }) + ' '
    store.set(DEMO_KEY, theirs)
    expect(putBack()).toBe(false)
    expect(store.get(DEMO_KEY)).toBe(theirs)
  })

  it('can undo an unsaved replacement when storage still has the same board', async () => {
    await add('Mine')
    const before = exportDemo()
    full = true
    const putBack = await swapDemo(() => demoApi.resetGuest())
    expect(isUnsaved()).toBe(true)
    expect(putBack()).toBe(true)
    expect(exportDemo()).toBe(before)
  })

  it('does not overwrite a board another tab saved after a successful swap', async () => {
    await add('Mine')
    const putBack = await swapDemo(() => demoApi.resetGuest())
    const theirs = JSON.stringify({ ...JSON.parse(store.get(DEMO_KEY)!), activity: [] })
    store.set(DEMO_KEY, theirs)
    expect(putBack()).toBe(false)
    expect(store.get(DEMO_KEY)).toBe(theirs)
  })

  it('does not capture a different tab’s board while awaiting the replacement', async () => {
    await add('Mine')
    let theirs = ''
    const putBack = await swapDemo(async () => {
      await demoApi.resetGuest()
      theirs = JSON.stringify({ ...JSON.parse(store.get(DEMO_KEY)!), activity: [] })
      store.set(DEMO_KEY, theirs)
    })
    expect(putBack()).toBe(false)
    expect(store.get(DEMO_KEY)).toBe(theirs)
  })

  it('validates a backup without touching the existing board until applied', async () => {
    const backup = exportDemo()
    await add('Mine')
    const before = exportDemo()
    expect(() => prepareDemoImport('{}')).toThrow('isn’t a Stride backup')
    const apply = prepareDemoImport(backup)
    expect(exportDemo()).toBe(before)
    apply()
    expect(exportDemo()).toBe(backup)
  })

  it('offers nothing when a backup is refused', async () => {
    const before = exportDemo()
    await expect(swapDemo(() => importDemo('{}'))).rejects.toThrow('isn’t a Stride backup')
    expect(exportDemo()).toBe(before)
  })
})

describe('when storage is full', () => {
  it('keeps every change until there is room, and says it isn’t saved', async () => {
    expect(isUnsaved()).toBe(false)
    full = true
    await add('One')
    await add('Two')
    expect(await titles()).toEqual(expect.arrayContaining(['One', 'Two']))
    expect(isUnsaved()).toBe(true)
    expect(exportDemo()).toContain('"Two"')
    expect(store.get(DEMO_KEY)).not.toContain('One')

    full = false
    await add('Three')
    expect(isUnsaved()).toBe(false)
    for (const title of ['One', 'Two', 'Three']) expect(store.get(DEMO_KEY)).toContain(title)
  })

  it('never writes over what another tab saved in the meantime', async () => {
    full = true
    await add('Mine')
    full = false
    const theirs = JSON.stringify({ ...JSON.parse(store.get(DEMO_KEY)!), comments: [] }) + ' '
    store.set(DEMO_KEY, theirs)
    await add('Mine too')
    expect(store.get(DEMO_KEY)).toBe(theirs)
    expect(isUnsaved()).toBe(true)
    expect(await titles()).toEqual(expect.arrayContaining(['Mine', 'Mine too']))

    // Choosing to start over does replace it.
    await demoApi.resetGuest()
    expect(isUnsaved()).toBe(false)
    expect(store.get(DEMO_KEY)).not.toBe(theirs)
  })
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

describe('guarded checklist writes', () => {
  it('rejects a changed or missing parent and preserves the newer step', async () => {
    const parent = await demoApi.createTask({ title: 'Parent', status: 'todo', position: 1, description: '- [ ] First' })
    const copy = await add('First')
    await demoApi.updateTask(parent.id, { description: '- [ ] Edited' }, parent)
    await expect(demoApi.updateTask(parent.id, { description: null }, parent, true)).rejects.toThrow('The checklist has changed.')
    expect((await demoApi.fetchTasks()).find(t => t.id === parent.id)?.description).toBe('- [ ] Edited')
    await demoApi.deleteTask(parent.id)
    await expect(demoApi.updateTask(parent.id, { description: null }, parent, true)).rejects.toThrow('That task no longer exists')
    expect((await demoApi.fetchTasks()).find(t => t.id === copy.id)?.title).toBe('First')
  })

  it('accepts an exactly matching description including null', async () => {
    const parent = await demoApi.createTask({ title: 'Parent', status: 'todo', position: 1, description: '- [ ] First' })
    await demoApi.updateTask(parent.id, { description: null }, parent, true)
    expect((await demoApi.fetchTasks()).find(t => t.id === parent.id)?.description).toBeNull()
    await demoApi.updateTask(parent.id, { description: parent.description }, { ...parent, description: null }, true)
    expect((await demoApi.fetchTasks()).find(t => t.id === parent.id)?.description).toBe(parent.description)
  })
})
