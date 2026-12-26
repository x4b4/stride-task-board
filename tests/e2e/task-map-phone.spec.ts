import { card, expect, test } from './helpers'

test('the task map scrolls inside its window on a narrow phone', async ({ board }) => {
  await board.setViewportSize({ width: 320, height: 650 })
  await card(board, 'Let people reorder labels').tap()
  await board.getByRole('button', { name: 'Map', exact: true }).tap()
  const map = board.getByRole('dialog', { name: 'Task map' })
  await expect(map.getByRole('button', { name: 'Close' })).toBeInViewport({ ratio: 1 })
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  const current = map.getByRole('button', { name: /^Let people reorder labels/ })
  await expect(current).toBeInViewport({ ratio: 0.9 }) // the map starts at the task it was opened from
  await current.tap()
  await expect(board.getByRole('dialog', { name: 'Let people reorder labels' })).toBeVisible()
})
