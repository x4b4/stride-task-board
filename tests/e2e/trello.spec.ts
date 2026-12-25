import AxeBuilder from '@axe-core/playwright'
import { card, column, expect, test } from './helpers'

const trello = (cards: object[]) => Buffer.from(JSON.stringify({
  lists: [{ id: 'l', name: 'Doing', closed: false, pos: 1 }],
  labels: [{ id: 'a', name: 'Sales' }, { id: 'b', name: 'Bug' }],
  members: [{ id: 'm', fullName: 'Sam Reed' }],
  checklists: [{ id: 'c', idCard: '0', pos: 1, checkItems: [{ name: 'Call', state: 'complete', pos: 1 }, { name: 'Write', state: 'incomplete', pos: 2 }] }],
  cards: cards.map((c, i) => ({ id: String(i), idList: 'l', closed: false, pos: i, ...c })),
}))

test('a Trello board comes in with its labels, people and checklists', async ({ board }) => {
  await board.keyboard.press('ControlOrMeta+k')
  await board.keyboard.type('add a list')
  await board.keyboard.press('Enter')
  const dialog = board.getByRole('dialog', { name: 'Add a list of tasks' })
  const file = dialog.locator('input[type=file]')
  await file.setInputFiles({ name: 'notes.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') })
  await expect(dialog.getByRole('alert')).toHaveText('That isn’t a Trello board.')
  await file.setInputFiles({ name: 'board.json', mimeType: 'application/json', buffer: trello([{ name: 'Win the deal', idLabels: ['a', 'b'], idMembers: ['m'] }]) })
  await expect(dialog.getByRole('status')).toHaveText('Left out, with no match here: Sales, Sam Reed.')
  expect((await new AxeBuilder({ page: board }).include('[role=dialog]').analyze()).violations).toEqual([])
  await dialog.getByRole('button', { name: 'Add 1 label and 1 person' }).click()
  await expect(dialog.getByText('Left out')).toHaveCount(0)
  await expect(dialog.getByRole('list', { name: 'Added to “Win the deal”' })).toContainText('Sam Reed')
  await dialog.getByRole('button', { name: 'Add 1 task' }).click()
  await expect(column(board, 'In Progress').getByRole('group').first()).toContainText('Win the deal')
  await expect(card(board, 'Win the deal')).toContainText('Sales')
  await expect(card(board, 'Win the deal')).toContainText('1/2')
})

test('a big Trello board says how much of it was taken', async ({ board }) => {
  await board.keyboard.press('ControlOrMeta+k')
  await board.keyboard.type('add a list')
  await board.keyboard.press('Enter')
  const dialog = board.getByRole('dialog', { name: 'Add a list of tasks' })
  await dialog.locator('input[type=file]').setInputFiles({ name: 'board.json', mimeType: 'application/json', buffer: trello(Array.from({ length: 130 }, (_, i) => ({ name: `Card ${i}` }))) })
  await expect(dialog.getByRole('status')).toHaveText('The first 100 of 130 cards, unfinished ones first.')
  await expect(dialog.getByRole('button', { name: 'Add 100 tasks' })).toBeEnabled()
})
