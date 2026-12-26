import { test } from './helpers'
import { undoSwap, undoKeepsPreferences } from './undo-swap-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`starting over and restoring a backup can be undone (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await undoSwap(board, true)
  })
  test(`board replacement Undo keeps newer preferences on a 320px phone (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await undoKeepsPreferences(board, true)
  })
}
