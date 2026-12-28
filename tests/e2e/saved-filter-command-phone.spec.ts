import { test } from './helpers'
import { savedFilterCommand } from './saved-filter-command-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme, reducedMotion: 'reduce', viewport: { width: 320, height: 720 } })
    test('Jump to restores a valid saved filter and omits unavailable or removed presets', async ({ board }) => savedFilterCommand(board, true))
  })
}
