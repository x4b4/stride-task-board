import { expect, test } from './helpers'
import { customBudget } from './what-now-custom-cases'
import { undoSkip } from './what-now-skip-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`what now fits a narrow phone (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.setViewportSize({ width: 320, height: 650 })
    const opener = board.getByRole('button', { name: 'What now?' })
    await expect(opener).toBeInViewport({ ratio: 1 })
    await opener.tap()
    const dialog = board.getByRole('dialog', { name: 'What now?' })
    await dialog.getByRole('button', { name: '4h', exact: true }).tap()
    expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    const start = dialog.getByRole('button', { name: 'Start', exact: true })
    await start.scrollIntoViewIfNeeded()
    await start.tap()
    await expect(board.getByRole('dialog', { name: /^Focus: / })).toBeVisible()
  })
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`what now accepts an exact custom budget (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.setViewportSize({ width: 320, height: 650 })
    await customBudget(board, true)
  })
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`what now can undo skipped suggestions (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.setViewportSize({ width: 320, height: 650 })
    await undoSkip(board, true)
  })
}
