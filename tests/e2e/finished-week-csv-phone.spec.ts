import { finishedWeekCsv } from './finished-week-csv-cases'
import { test } from './helpers'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`phone downloads the chosen matching completed week (${colorScheme})`, async ({ board }) => {
    await board.setViewportSize({ width: 320, height: 650 })
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await finishedWeekCsv(board, true)
  })
}
