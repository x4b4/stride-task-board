import { test } from './helpers'
import { loggedSort } from './logged-sort-cases'
for (const colorScheme of ['light', 'dark'] as const) {
  test(`sort by logged time in ${colorScheme}`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await loggedSort(board)
  })
}
