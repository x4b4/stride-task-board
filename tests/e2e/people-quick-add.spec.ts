import { test } from './helpers'
import { peopleQuickAdd } from './people-quick-add-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`People calendar quick-add works with the keyboard at 320px (${colorScheme})`, async ({ board }) => {
    test.setTimeout(90_000) // Three task creations, a cancel and a draft round trip.
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await peopleQuickAdd(board, false)
  })
}
