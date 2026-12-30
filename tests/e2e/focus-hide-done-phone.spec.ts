import { focusHideDone } from './focus-hide-done-cases'
import { test } from './helpers'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`phone focus hides completed checklist steps (${colorScheme})`, async ({ board }) => {
    await board.setViewportSize({ width: 320, height: 650 })
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await focusHideDone(board, true)
  })
}
