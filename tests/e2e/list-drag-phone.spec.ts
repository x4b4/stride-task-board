import { expect, test } from './helpers'

test('press and hold a list row, then drag it to an empty group', async ({ board }) => {
  await board.getByRole('button', { name: 'List view' }).tap()
  await board.getByLabel('Search tasks').filter({ visible: true }).fill('Weekly digest')
  const row = (group: string) => board.getByRole('region', { name: group, exact: true }).getByRole('listitem')
  await expect(row('In Review')).toHaveCount(1)
  const box = (await row('In Review').boundingBox())!
  const cdp = await board.context().newCDPSession(board)
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
  const x = box.x + 150
  await touch('touchStart', x, box.y + 20)
  const spot = board.locator('[data-empty-spot]').filter({ hasText: 'Done' })
  await expect(spot).toBeVisible()
  const to = (await spot.boundingBox())!
  for (let i = 1; i <= 8; i++) await touch('touchMove', x + ((to.x + 30 - x) * i) / 8, box.y + 20 + ((to.y - box.y) * i) / 8)
  await expect(spot).toHaveClass(/border-accent/)
  await touch('touchEnd')
  await expect(row('Done')).toHaveCount(1)
})
