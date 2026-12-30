import { bulkNameSearch } from './bulk-name-search-cases'
import { test } from './helpers'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`phone search bulk people and labels without changing other tasks (${colorScheme})`, async ({ board }) => {
    await board.setViewportSize({ width: 320, height: 690 })
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await bulkNameSearch(board, true, colorScheme === 'dark')
  })
}
