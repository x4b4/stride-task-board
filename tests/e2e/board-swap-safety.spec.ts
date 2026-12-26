import { test } from './helpers'
import { pendingDeletion, staleTimer } from './board-swap-safety-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`a restored task survives a pending deletion (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await pendingDeletion(board, false)
  })
  test(`a replacement board does not inherit the old focus timer (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await staleTimer(board, false)
  })
}
