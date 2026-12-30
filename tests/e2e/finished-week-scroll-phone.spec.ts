import { finishedWeekScroll } from './finished-week-scroll-cases'
import { test } from './helpers'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`phone changes a finished week without keeping the old scroll (${colorScheme})`, async ({ board }) => {
    await board.setViewportSize({ width: 320, height: 650 })
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await finishedWeekScroll(board, true)
  })
}
