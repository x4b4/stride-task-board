import { test } from './helpers'
import { mixedImportDates } from './mixed-import-dates-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`mixed spreadsheet dates stay accurate through partial retry (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await mixedImportDates(board, false)
  })
}
