import type { Page } from '@playwright/test'
import { card, column, expect, expectFocusClock, savedFocusTimer, test } from './helpers'

const TITLE = 'Weekly digest email'

/** The real window has no page Playwright can drive, so a popup stands in for it. */
const standIn = (page: Page) => page.evaluate(() => {
  Object.defineProperty(window, 'documentPictureInPicture', { configurable: true, value: {
    requestWindow: async ({ width, height }: { width: number; height: number }) => window.open('', '', `popup,width=${width},height=${height}`),
  } })
})
const focusOn = async (board: Page, title: string) => {
  await card(board, title).focus()
  await board.keyboard.press('f')
  return board.getByRole('dialog', { name: `Focus: ${title}` })
}
const float = async (board: Page) => {
  const opened = board.waitForEvent('popup')
  await board.getByRole('button', { name: 'Keep timer on top' }).click()
  return opened
}

test('the focus timer moves to a window that stays on top', async ({ board }) => {
  await standIn(board)
  const focus = await focusOn(board, TITLE)
  await focus.getByRole('button', { name: 'Start' }).click()
  const small = await float(board)
  await expect(focus).toHaveCount(0)
  await expect(small.getByRole('heading', { name: TITLE })).toBeVisible()
  const clock = small.getByRole('timer', { name: 'Time left' })
  const { endsAt } = await savedFocusTimer(board)
  await expectFocusClock(small, clock, endsAt!)
  // It has the app's styles, and everything fits.
  expect(await small.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(12, 16, 28)')
  await small.setViewportSize({ width: 320, height: 120 })
  expect(await small.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight])).toEqual([320, 120])

  await small.getByRole('button', { name: 'Pause' }).click()
  await expect.poll(async () => (await savedFocusTimer(board)).endsAt).toBeNull()
  await small.getByRole('button', { name: 'Start' }).click()
  await expect.poll(async () => (await savedFocusTimer(board)).endsAt).not.toBeNull()

  const closed = small.waitForEvent('close')
  await small.getByRole('button', { name: 'Mark done' }).click()
  await closed
  await expect(column(board, 'Done').getByText(TITLE)).toBeVisible()
  await expect(board.getByRole('button', { name: /^Return to focus/ })).toHaveCount(0)
})

test('closing the small window leaves the timer on the board', async ({ board }) => {
  await standIn(board)
  await focusOn(board, TITLE)
  const small = await float(board)
  await small.close()
  await board.getByRole('button', { name: `Return to focus: ${TITLE}` }).click()
  const again = await float(board)
  await expect(again.getByRole('heading', { name: TITLE })).toBeVisible()
  const closed = again.waitForEvent('close')
  await board.getByRole('button', { name: 'Dismiss focus timer' }).click()
  await closed
})

test('the small window goes on to the next task picked', async ({ board }) => {
  await standIn(board)
  const [first, second] = [TITLE, 'Fix drag flicker in Safari']
  await board.getByRole('button', { name: 'List view' }).click()
  await board.getByRole('button', { name: 'Select', exact: true }).click()
  for (const title of [first, second]) await board.getByRole('checkbox', { name: title, exact: true }).press('Space')
  await board.getByRole('group', { name: 'Selected tasks' }).getByRole('button', { name: 'Focus', exact: true }).click()
  const small = await float(board)
  const heading = small.getByRole('heading')
  const before = await heading.innerText()
  await small.getByRole('button', { name: 'Mark done' }).click()
  await expect(heading).toHaveText(before === first ? second : first)
  await expect(small.getByRole('button', { name: 'Start' })).toBeVisible()
  const closed = small.waitForEvent('close')
  await small.getByRole('button', { name: 'Mark done' }).click()
  await closed
})

test('browsers without small windows don’t offer one', async ({ board }) => {
  await board.addInitScript(() => Object.defineProperty(window, 'documentPictureInPicture', { value: undefined }))
  await board.reload()
  const focus = await focusOn(board, TITLE)
  await expect(focus.getByRole('button', { name: 'Start' })).toBeVisible()
  await expect(focus.getByRole('button', { name: 'Keep timer on top' })).toHaveCount(0)
})
