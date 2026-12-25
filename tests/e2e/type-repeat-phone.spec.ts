import { column, expect, test } from './helpers'

test('a typed repeat and the hint fit on a phone', async ({ board }) => {
  await column(board, 'To Do').getByRole('button', { name: 'Quick add' }).tap()
  await expect(board.getByText('every week')).toBeVisible()
  await board.getByLabel('New task title').fill('Call the plant shop #bug @mia !high ~45m every other wednesday')
  await expect(board.getByRole('list', { name: 'Added to the task' })).toContainText('Every 2 weeks, from')
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.body.scrollWidth <= innerWidth)).toBe(true)
})
