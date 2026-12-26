import { test } from './helpers'
import { createWithLowPriority, drawerPriorityFits } from './priority-fit-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`priority choices fit a 320px touch viewport (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.setViewportSize({ width: 320, height: 650 })
    await createWithLowPriority(board, true)
    await drawerPriorityFits(board, true)
  })
}
