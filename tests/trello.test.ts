import { describe, expect, it } from 'vitest'
import { parseDescription } from '../src/lib/checklist'
import { MAX_LIST, listedTasks } from '../src/lib/taskList'
import { parseTaskTable } from '../src/lib/taskTable'
import { readTrello } from '../src/lib/trello'

const named = (id: string, name: string) => ({ id, name, color: '#000000', created_at: '' })
const labels = [named('bug', 'Bug')]
const members = [named('ava', 'Ava Chen')]
const card = (name: string, more: object = {}) => ({ id: name, name, desc: '', due: null, dueComplete: false, closed: false, idList: 'doing', idLabels: [], idMembers: [], pos: 1, ...more })
const board = (cards: object[], more: object = {}) =>
  JSON.stringify({
    name: 'Launch',
    lists: [
      { id: 'done', name: 'Done', closed: false, pos: 3 },
      { id: 'todo', name: 'This week', closed: false, pos: 1 },
      { id: 'doing', name: 'Doing', closed: false, pos: 2 },
      { id: 'old', name: 'To do', closed: true, pos: 0 },
    ],
    labels: [{ id: 'l1', name: 'Bug', color: 'red' }, { id: 'l2', name: 'Sales, EU', color: 'blue' }, { id: 'l3', name: '', color: 'green' }],
    members: [{ id: 'm1', fullName: 'Ava Chen', username: 'ava' }, { id: 'm2', fullName: 'Sam Reed', username: 'sam' }],
    checklists: [],
    cards,
    ...more,
  })
const table = (json: string) => parseTaskTable(readTrello(json)!.csv, { labels, members })!
const made = (json: string) => listedTasks(table(json).tasks, 'todo', [])

describe('reading a Trello board', () => {
  it.each(['', 'Buy milk', '{', '{not json}', '{"tasks":[]}', '{"lists":{},"cards":[]}', '[]', 'null'])('leaves anything else alone: %j', (text) => {
    expect(readTrello(text)).toBeNull()
  })
  it('keeps lists, people, labels, dates and notes, in board order', () => {
    const json = board([
      card('Ship "v2", then rest', { desc: 'One\nTwo', due: '2030-05-04T12:00:00.000Z', idLabels: ['l1', 'l3'], idMembers: ['m1'], pos: 2 }),
      card('First', { pos: 1 }),
      card('Plan', { idList: 'todo' }),
      card('Launched', { idList: 'done' }),
      card('Ticked', { dueComplete: true, pos: 3 }),
    ])
    expect(made(json)).toMatchObject([
      { title: 'Plan', status: 'todo' },
      { title: 'First', status: 'in_progress', due_date: null, description: null },
      { title: 'Ship "v2", then rest', status: 'in_progress', due_date: '2030-05-04', label_ids: ['bug'], assignee_ids: ['ava'], description: 'One\nTwo' },
      { title: 'Ticked', status: 'done' },
      { title: 'Launched', status: 'done' },
    ])
    expect(table(json).leftOut).toEqual([])
  })
  it('leaves archived cards and lists behind', () => {
    expect(made(board([card('Gone', { closed: true }), card('Hidden', { idList: 'old' }), card('Here')])).map((t) => t.title)).toEqual(['Here'])
  })
  it('turns checklists into steps, which outlast a long description', () => {
    const checklists = [
      { id: 'b', idCard: 'Pack', pos: 2, checkItems: [{ name: 'Charger', state: 'incomplete', pos: 1 }] },
      { id: 'a', idCard: 'Pack', pos: 1, checkItems: [{ name: 'Socks', state: 'incomplete', pos: 2 }, { name: 'Shirts', state: 'complete', pos: 1 }] },
    ]
    const [task] = made(board([card('Pack', { desc: 'x'.repeat(9000) })], { checklists }))
    expect(task.description!.length).toBeLessThanOrEqual(5000)
    expect(parseDescription(task.description).items).toEqual([{ text: 'Shirts', done: true }, { text: 'Socks', done: false }, { text: 'Charger', done: false }])
  })
  it('names the labels and people the board doesn’t have yet', () => {
    const { missing, leftOut } = table(board([card('A', { idLabels: ['l2'], idMembers: ['m2', 'm1'] }), card('B', { idMembers: ['m2'] })]))
    expect(missing).toEqual({ labels: ['Sales, EU'], people: ['Sam Reed'] })
    expect(leftOut).toEqual(['Sales, EU', 'Sam Reed'])
  })
  it('drops finished cards first when there are too many', () => {
    const many = [card('Finished', { idList: 'done' }), ...Array.from({ length: MAX_LIST + 5 }, (_, i) => card(`Card ${i}`, { pos: i }))]
    expect(readTrello(board(many))!.cards).toBe(MAX_LIST + 6)
    const titles = made(board(many)).map((t) => t.title)
    expect(titles).toHaveLength(MAX_LIST)
    expect(titles).not.toContain('Finished')
  })
  it('survives a damaged file', () => {
    expect(made(board([card('Ok', { due: 'soon', idLabels: null, idMembers: ['who'], pos: 'x' }), null as never, { idList: 'doing' }], { members: null, checklists: 3 }))).toMatchObject([{ title: 'Ok', due_date: null }])
  })
})
