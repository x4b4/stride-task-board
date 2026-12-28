import { test } from './helpers'
import { compactFilters } from './compact-filter-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme, reducedMotion: 'reduce' })
    test('long filter lists search and preserve checked choices', async ({ board }) => compactFilters(board, false))
  })
}
