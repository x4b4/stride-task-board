import { test } from './helpers'
import { loggedSort } from './logged-sort-cases'
test('sort by logged time on a phone', async ({ board }) => {
  await board.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await board.setViewportSize({ width: 320, height: 720 })
  await loggedSort(board, true)
})
