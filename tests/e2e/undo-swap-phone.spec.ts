import { test } from './helpers'
import { undoSwap } from './undo-swap-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`starting over and restoring a backup can be undone (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await undoSwap(board, true)
  })
}
