import { test } from './helpers'
import { savedFilterCommand } from './saved-filter-command-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme, reducedMotion: 'reduce' })
    test('Jump to restores a valid saved filter and omits unavailable or removed presets', async ({ board }) => savedFilterCommand(board, false))
  })
}
