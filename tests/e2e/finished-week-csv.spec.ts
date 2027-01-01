import { finishedWeekCsv } from './finished-week-csv-cases'
import { test } from './helpers'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`finished week CSV contains only the chosen matching tasks (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await finishedWeekCsv(board, false)
  })
}
