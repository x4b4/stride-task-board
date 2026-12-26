import { test } from './helpers'
import { isoQuickAdd } from './iso-quick-add-cases'
for (const colorScheme of ['light', 'dark'] as const) {
  test(`quick add and list accept exact calendar dates (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await isoQuickAdd(board, false)
  })
}
