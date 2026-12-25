import { card, column, expect, test } from './helpers'

test('a demo board opens and saves without internet', async ({ board, context }) => {
  await board.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await context.setOffline(true)
  await board.reload()
  await expect(card(board, 'Weekly digest email')).toBeVisible()

  await column(board, 'To Do').getByRole('button', { name: 'Quick add' }).click()
  await board.getByLabel('New task title').fill('Written on a plane')
  await board.keyboard.press('Enter')
  await expect(card(board, 'Written on a plane')).toBeVisible()

  await board.goto('/?demo')
  await expect(card(board, 'Written on a plane')).toBeVisible()
  expect(await board.evaluate(() => document.fonts.check('16px "Geist Variable"'))).toBe(true)
})
