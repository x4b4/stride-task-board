import { test } from './helpers'
import { distinctTitles, retryChosenRows } from './distinct-task-titles-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`distinct technical and non-Latin titles remain on a narrow phone (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.setViewportSize({ width: 320, height: 650 })
    await distinctTitles(board)
  })
  test(`failed chosen rows stay available for retry on a narrow phone (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.setViewportSize({ width: 320, height: 650 })
    await retryChosenRows(board)
  })
}
