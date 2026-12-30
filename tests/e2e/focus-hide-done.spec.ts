import { focusHideDone } from './focus-hide-done-cases'
import { test } from './helpers'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`focus hides completed checklist steps without changing the timer (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await focusHideDone(board, false)
  })
}
