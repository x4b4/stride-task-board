import { test } from './helpers'
import { distinctTitles, retryChosenRows } from './distinct-task-titles-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`distinct technical and non-Latin titles remain in a list (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await distinctTitles(board)
  })
  test(`failed chosen rows still appear for retry after leaving out duplicates (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await retryChosenRows(board)
  })
}
