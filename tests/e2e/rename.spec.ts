import AxeBuilder from '@axe-core/playwright'
import { card, column, expect, test } from './helpers'

const OLD = 'Weekly digest email'

test('R renames a card in place, and Ctrl Z takes it back', async ({ board }) => {
  await card(board, OLD).focus()
  await board.keyboard.press('r')
  const box = board.getByRole('textbox', { name: 'Task title' })
  await expect(box).toBeFocused()
  // Keys that are shortcuts elsewhere, or would pick up the card, are only text here.
  await box.fill('')
  await board.keyboard.type('Monthly digest c x')
  await board.keyboard.press('ArrowLeft')
  await expect(box).toHaveValue('Monthly digest c x')
  await board.keyboard.press('Enter')
  await expect(column(board, 'In Review').getByText('Monthly digest c x')).toBeVisible()
  await expect(card(board, 'Monthly digest c x')).toBeFocused()
  await expect(board.getByRole('dialog')).toHaveCount(0)
  await board.keyboard.press('Control+z')
  await expect(card(board, OLD)).toBeVisible()
})

test('Escape and an empty title keep the old one', async ({ board }) => {
  const box = board.getByRole('textbox', { name: 'Task title' })
  for (const [text, key] of [['Gone', 'Escape'], ['  ', 'Enter']]) {
    await card(board, OLD).focus()
    await board.keyboard.press('r')
    await box.fill(text)
    await board.keyboard.press(key)
    await expect(box).toHaveCount(0)
    await expect(card(board, OLD)).toBeFocused()
  }
})

test('rename from the menu, and save by clicking away', async ({ board }) => {
  await card(board, OLD).click({ button: 'right' })
  await board.getByRole('button', { name: 'Rename' }).click()
  const box = board.getByRole('textbox', { name: 'Task title' })
  await expect(box).toBeFocused()
  // Clicking in the box moves the cursor, and doesn't open the task.
  await box.click()
  await expect(board.getByRole('dialog')).toHaveCount(0)
  await box.fill('Digest')
  expect((await new AxeBuilder({ page: board }).analyze()).violations).toEqual([])
  await board.getByRole('heading', { level: 1 }).click()
  await expect(card(board, 'Digest')).toBeVisible()
})

test('in a list, only the row you chose is renamed in place', async ({ board }) => {
  await board.keyboard.press('v')
  await board.getByLabel('Group by').selectOption('person')
  // Ava and Leo share this one, so it has two rows.
  const rows = board.getByRole('button', { name: 'Keyboard shortcuts for the whole board', exact: true })
  await expect(rows).toHaveCount(2)
  await rows.nth(1).focus()
  await board.keyboard.press('r')
  const box = board.getByRole('textbox', { name: 'Task title' })
  await expect(box).toHaveCount(1)
  await expect(rows).toHaveCount(1)
  await box.fill('Shortcuts')
  await board.keyboard.press('Enter')
  await expect(board.getByRole('button', { name: 'Shortcuts', exact: true })).toHaveCount(2)
})

test('the calendar has no rename', async ({ board }) => {
  await board.keyboard.press('v')
  await board.keyboard.press('v')
  await board.locator('main [data-task]').first().click({ button: 'right' })
  await expect(board.getByRole('button', { name: 'Duplicate' })).toBeVisible()
  await expect(board.getByRole('button', { name: 'Rename' })).toHaveCount(0)
})
