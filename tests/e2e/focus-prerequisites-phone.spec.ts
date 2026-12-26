import { test } from './helpers'
import { prerequisitesBeforeUrgentWork } from './focus-prerequisites-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`what now prioritizes matching prerequisites on a narrow phone (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.setViewportSize({ width: 320, height: 650 })
    await prerequisitesBeforeUrgentWork(board)
  })
}
