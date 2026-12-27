import { card, expect, test } from './helpers'

test('tap a due date to change it', async ({ board }) => {
  const due = card(board, 'Design onboarding empty states').getByRole('button', { name: /Change due date/ })
  const before = await due.innerText()
  await due.tap()
  const box = board.getByLabel('Due date', { exact: true })
  // Smaller text makes iPhones zoom in.
  expect(await box.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16)
  await board.getByRole('button', { name: 'In a week' }).tap()
  await expect(board.getByRole('dialog')).toHaveCount(0)
  await expect(due).toBeFocused()
  await expect(due).not.toHaveText(before)
})
