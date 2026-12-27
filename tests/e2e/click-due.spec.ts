import AxeBuilder from '@axe-core/playwright'
import { card, expect, test, undo } from './helpers'

const TASK = 'Design onboarding empty states'

test('click a due date on a card to change it, with undo', async ({ board }) => {
  const due = card(board, TASK).getByRole('button', { name: /Change due date/ })
  const before = await due.innerText()
  await due.click()
  const menu = board.getByRole('dialog', { name: `Change “${TASK}”` })
  await expect(menu.getByRole('button')).toHaveText(['Today', 'Tomorrow', 'In a week', 'Set', 'Remove due date'])
  expect((await new AxeBuilder({ page: board }).analyze()).violations).toEqual([])
  await menu.getByRole('button', { name: 'Tomorrow' }).click()
  await expect(menu).toHaveCount(0)
  await expect(due).toHaveText('Tomorrow')
  await expect(due).toBeFocused()
  await undo(board)
  await expect(due).toHaveText(before)
})

test('type any date with the keyboard', async ({ board }) => {
  const due = card(board, TASK).getByRole('button', { name: /Change due date/ })
  await due.focus()
  await board.keyboard.press('Enter')
  const menu = board.getByRole('dialog', { name: `Change “${TASK}”` })
  await expect(menu).toBeFocused()
  for (let i = 0; i < 4; i++) await board.keyboard.press('ArrowDown')
  const box = menu.getByLabel('Due date', { exact: true })
  await expect(box).toBeFocused()
  await box.fill('2031-03-09')
  await board.keyboard.press('Enter')
  await expect(due).toContainText('Mar 9, 2031')
  await due.press('Enter')
  await board.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
  await expect(due).toBeFocused()
})

test('the list does the same, and finished or ticked tasks stay plain', async ({ board }) => {
  await board.getByRole('button', { name: 'List view' }).click()
  const row = board.getByRole('listitem').filter({ hasText: TASK })
  await row.getByRole('button', { name: /Change due date/ }).click()
  await board.getByRole('button', { name: 'Remove due date' }).click()
  await expect(row.getByRole('button', { name: /Change due date/ })).toHaveCount(0)
  await expect(board.getByRole('listitem').filter({ hasText: 'Keep every guest' }).getByRole('button', { name: /Change due date/ })).toHaveCount(0)
  await board.getByRole('button', { name: 'Select', exact: true }).click()
  await expect(board.getByRole('button', { name: /Change due date/ })).toHaveCount(0)
})

test('a task without a date gets any day from its menu', async ({ board }) => {
  const task = card(board, 'Let people reorder labels')
  await task.click({ button: 'right' })
  await board.getByRole('button', { name: 'Pick a date' }).click()
  await board.getByLabel('Due date', { exact: true }).fill('2031-03-09')
  await board.getByRole('button', { name: 'Set', exact: true }).click()
  await expect(task).toContainText('Mar 9, 2031')
})

test('a card can still be dragged by its date', async ({ board }) => {
  const from = await card(board, TASK).getByRole('button', { name: /Change due date/ }).boundingBox()
  const to = await board.getByLabel('In Review column', { exact: true }).boundingBox()
  await board.mouse.move(from!.x + 10, from!.y + 8)
  await board.mouse.down()
  await board.mouse.move(from!.x + 60, from!.y + 30, { steps: 5 })
  await board.mouse.move(to!.x + to!.width / 2, to!.y + 200, { steps: 12 })
  await board.mouse.up()
  await expect(board.getByLabel('In Review column', { exact: true }).getByText(TASK)).toBeVisible()
  await expect(board.getByRole('dialog')).toHaveCount(0)
})
