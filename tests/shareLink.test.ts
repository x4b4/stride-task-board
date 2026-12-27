import { deflateRawSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { isShareHash, readShare, shareLink, TOO_LONG } from '../src/lib/shareLink'
import { listedTasks } from '../src/lib/taskList'
import { parseTaskTable } from '../src/lib/taskTable'
import type { Task } from '../src/lib/types'

const task: Task = {
  id: 'task-id', user_id: 'private-id', title: 'Plan "résumé", 🎉 review', description: 'One, two\n\n- [x] Call\n- [ ] Write\n\nTakes 1h 30m\n\nSpent 25m\n\nWaiting on #secret-id',
  status: 'in_progress', priority: 'high', due_date: '2027-01-05', position: 0,
  created_at: '', updated_at: '', assignee_ids: ['m1'], label_ids: ['l1'], comment_count: 2,
}
const named = (id: string, name: string) => ({ id, name, color: '', created_at: '' })
const members = [named('m1', 'Mia Lopez'), named('m2', 'Not involved')]
const labels = [named('l1', 'Bug')]
const from = 'https://me:pw@example.com/stride/?demo&token=x#task=1'

describe('share link', () => {
  it('carries a copy of the tasks, and nothing else from the board or address', async () => {
    const link = new URL(await shareLink(from, [task, { ...task, id: '2', title: '=1+1', description: null, due_date: null }], members, labels))
    expect(link.href).toMatch(/^https:\/\/example\.com\/stride\/\?demo#add=[\w-]+$/)
    expect(isShareHash(link.hash)).toBe(true)
    const text = (await readShare(link.hash))!
    expect(text).not.toMatch(/secret-id|private-id|Not involved|Spent/)
    const [first, second] = listedTasks(parseTaskTable(text, { members, labels })!.tasks, 'todo', [])
    expect(first).toMatchObject({
      title: task.title, status: 'in_progress', priority: 'high', due_date: '2027-01-05', assignee_ids: ['m1'], label_ids: ['l1'],
      description: 'One, two\n\n- [x] Call\n- [ ] Write\n\nTakes 1h 30m',
    })
    expect(second).toMatchObject({ title: '=1+1', due_date: null })
  })

  it('offers the names a board doesn’t have yet', async () => {
    const text = (await readShare(new URL(await shareLink(from, [task], members, labels)).hash))!
    expect(parseTaskTable(text, { members: [], labels: [] })!.missing).toEqual({ labels: ['Bug'], people: ['Mia Lopez'] })
  })

  it('refuses more than a link can hold', async () => {
    await expect(shareLink(from, Array.from({ length: 101 }, (_, i) => ({ ...task, id: String(i) })), [], [])).rejects.toThrow(TOO_LONG)
    const noise = Array.from({ length: 9000 }, (_, i) => String.fromCharCode(0x4e00 + ((i * 7919) % 20000))).join('')
    await expect(shareLink(from, [{ ...task, description: noise }], [], [])).rejects.toThrow(TOO_LONG)
  })

  it('refuses non-table, empty and oversized incoming task lists before preview', async () => {
    const pack = (text: string) => '#add=' + deflateRawSync(text).toString('base64url')
    for (const text of [',', ';', '"",""', 'A plain list', 'Title,Status', 'Title,Status\n,Done', 'Title,Status\n' + 'A task,To Do\n'.repeat(101)]) {
      expect(await readShare(pack(text))).toBeNull()
    }
    expect(await readShare('#add=' + 'A'.repeat(8000))).toBeNull()
    expect(await readShare(pack('Title,Status\nFictional task,To Do').replace('#add=', '#not-add='))).toBeNull()
  })

  it('refuses a damaged link or one that unpacks too far', async () => {
    const good = new URL(await shareLink(from, [task], members, labels)).hash
    for (const bad of ['#add=', '#add=%%%', '#add=hello', good.slice(0, -20)]) expect(await readShare(bad)).toBeNull()
    const huge = new Blob([new Uint8Array(3_000_000)]).stream().pipeThrough(new CompressionStream('deflate-raw'))
    const code = btoa(String.fromCharCode(...new Uint8Array(await new Response(huge).arrayBuffer())))
    expect(await readShare('#add=' + code.replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, ''))).toBeNull()
  })
})

it('preserves quoted names in shared links without revealing unrelated names', async () => {
  const people = [named('m1', 'Smith, Jane'), named('m2', 'Not involved')]
  const tags = [named('l1', 'QA; "Review" | Design'), named('l2', 'Not shared')]
  const text = (await readShare(new URL(await shareLink(from, [task], people, tags)).hash))!
  const empty = parseTaskTable(text, { members: [], labels: [] })!
  expect(empty.missing).toEqual({ people: ['Smith, Jane'], labels: ['QA; "Review" | Design'] })
  expect(text).not.toMatch(/Not involved|Not shared/)
  expect(listedTasks(parseTaskTable(text, { members: people, labels: tags })!.tasks, 'todo', [])[0]).toMatchObject({ assignee_ids: ['m1'], label_ids: ['l1'] })
})

it('copies a literal code sample without dependency metadata or recorded time', async () => {
  const sample = '```text\nWaiting on #literal-example\nSpent 2h\nRepeats every week\n- [ ] literal step\n```'
  const description = `Example\n\n${sample}\n\nTakes 30m\n\nSpent 5m\n\nWaiting on #secret-id`
  const text = (await readShare(new URL(await shareLink(from, [{ ...task, description }], members, labels)).hash))!
  expect(text).not.toMatch(/secret-id|Spent 5m/)
  expect(listedTasks(parseTaskTable(text, { members, labels })!.tasks, 'todo', [])[0].description).toBe(`Example\n\n${sample}\n\nTakes 30m`)
})
