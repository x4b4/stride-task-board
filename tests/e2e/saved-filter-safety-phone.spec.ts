import { test } from './helpers'
import { savedFilterSafety } from './saved-filter-safety-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme, reducedMotion: 'reduce', viewport: { width: 320, height: 740 }, hasTouch: true, isMobile: true })
    test('open saved filter menus keep newer presets and failed drafts', async ({ board }) => savedFilterSafety(board, true))
  })
}
