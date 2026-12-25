import { expect, test } from './helpers'

test('times on cards and columns never widen the page on a phone', async ({ board }) => {
  await expect(board.getByRole('region', { name: 'To Do column' }).locator('header')).toContainText('3h')
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.body.scrollWidth <= innerWidth)).toBe(true)
  await board.getByRole('button', { name: 'List view' }).tap()
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
