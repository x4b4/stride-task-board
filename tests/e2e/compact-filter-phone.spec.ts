import { test } from './helpers'
import { compactFilters } from './compact-filter-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme, reducedMotion: 'reduce', viewport: { width: 320, height: 740 } })
    test('long filter lists search and preserve checked choices', async ({ board }) => compactFilters(board, true))
  })
}
