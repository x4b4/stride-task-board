import { card, expect, test } from './helpers'

test('press and hold a card to move it to another row', async ({ board }) => {
  await board.evaluate(() => localStorage.setItem('stride-rows', 'person'))
  await board.reload()
  const to = board.getByRole('group', { name: 'Leo Park, To Do', exact: true })
  const from = (await card(board, 'Design onboarding empty states').boundingBox())!
  await to.scrollIntoViewIfNeeded()
  const start = (await card(board, 'Design onboarding empty states').boundingBox()) ?? from
  const end = (await to.boundingBox())!
  const cdp = await board.context().newCDPSession(board)
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
  const x = start.x + 90
  await touch('touchStart', x, start.y + 14)
  await board.waitForTimeout(260) // the hold itself
  for (let i = 1; i <= 8; i++) await touch('touchMove', x, start.y + 14 + ((end.y + 20 - start.y - 14) * i) / 8)
  await touch('touchEnd')
  await expect(to).toContainText('Design onboarding')
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
