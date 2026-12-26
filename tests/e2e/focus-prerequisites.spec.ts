import { test } from './helpers'
import { prerequisitesBeforeUrgentWork } from './focus-prerequisites-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`what now prioritizes matching prerequisites without exposing hidden tasks (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await prerequisitesBeforeUrgentWork(board)
  })
}
