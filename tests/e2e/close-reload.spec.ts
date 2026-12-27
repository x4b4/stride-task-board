import { test } from './helpers'
import { closeBeforeReload } from './close-reload-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`closing a task survives an immediate reload and Forward still opens it (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await closeBeforeReload(board, false)
  })
}
