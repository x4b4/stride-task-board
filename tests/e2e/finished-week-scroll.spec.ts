import { finishedWeekScroll } from './finished-week-scroll-cases'
import { test } from './helpers'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`changing a finished week starts the new list at the top (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await finishedWeekScroll(board, false)
  })
}
