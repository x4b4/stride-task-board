import { card, expect, test } from './helpers'

test('rename a card by touch', async ({ board }) => {
  await board.getByRole('button', { name: 'Change “Fix drag flicker in Safari”' }).tap()
  await board.getByRole('button', { name: 'Rename' }).tap()
  const box = board.getByRole('textbox', { name: 'Task title' })
  await expect(box).toBeFocused()
  // Smaller text makes iPhones zoom in.
  expect(await box.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16)
  await box.fill('Fix flicker')
  await box.press('Enter')
  await expect(card(board, 'Fix flicker')).toBeVisible()
  await expect(board.getByRole('dialog')).toHaveCount(0)
})
