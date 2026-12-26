import { test } from './helpers'
import { exportScope } from './export-scope-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`downloads keep dependencies inside the export on a 320px phone (${colorScheme})`, async ({ board }) => {
    test.setTimeout(90_000)
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await exportScope(board, true)
  })
}
