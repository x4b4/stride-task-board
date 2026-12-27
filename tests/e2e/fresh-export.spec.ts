import { test } from './helpers'
import { freshExport } from './fresh-export-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`exports use the latest change and stay in scope (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await freshExport(board, false)
  })
}
