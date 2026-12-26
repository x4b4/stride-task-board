import { card, expect, test } from './helpers'

test('press and hold a card to move it to another row', async ({ board }) => {
  await board.evaluate(() => localStorage.setItem('stride-rows', 'person'))
  await board.reload()
  const held = card(board, 'Design onboarding empty states')
  const to = board.getByRole('group', { name: 'Leo Park, To Do', exact: true })
  await held.scrollIntoViewIfNeeded()
  const start = (await held.boundingBox())!
  const end = (await to.boundingBox())!
  const cdp = await board.context().newCDPSession(board)
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', y = 0) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: start.x + 90, y }] })
  const from = start.y + 14
  const target = end.y + end.height - 30
  await touch('touchStart', from)
  await expect(held).toHaveClass(/opacity-40/) // held long enough to be picked up
  for (let i = 1; i <= 8; i++) await touch('touchMove', from + ((target - from) * i) / 8)
  await expect(to).toHaveClass(/bg-accent-soft/)
  await touch('touchEnd')
  await expect(to).toContainText('Design onboarding')
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
