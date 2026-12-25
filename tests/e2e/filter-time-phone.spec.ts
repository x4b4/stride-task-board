import { expect, test } from './helpers'

test('filtering by time needed fits a phone', async ({ board }) => {
  await board.getByRole('button', { name: /^Filter/ }).tap()
  await board.getByRole('checkbox', { name: '30 minutes to 2 hours', exact: true }).check()
  await board.keyboard.press('Escape')
  await expect(board.locator('[data-task]')).toHaveCount(1)
  await expect(board.getByRole('button', { name: 'Remove filter: 30 minutes to 2 hours' })).toBeVisible()
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await board.getByRole('button', { name: 'Remove filter: 30 minutes to 2 hours' }).tap()
  await expect(board.locator('[data-task]')).toHaveCount(8)
})
