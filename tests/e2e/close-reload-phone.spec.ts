import { test } from './helpers'
import { closeBeforeReload, closeWithStaleAddress } from './close-reload-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`closing a task survives an immediate reload and Forward still opens it (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await closeBeforeReload(board, true)
  })
  test(`a stale reload address does not reopen the closed task (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await closeWithStaleAddress(board, true)
  })
}
