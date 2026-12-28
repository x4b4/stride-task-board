import { test } from './helpers'
import { savedFilterSafety } from './saved-filter-safety-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme, reducedMotion: 'reduce' })
    test('open saved filter menus keep newer presets and failed drafts', async ({ board }) => savedFilterSafety(board, false))
  })
}
