import { test } from './helpers'
import { commandContext } from './command-context-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme, reducedMotion: 'reduce', viewport: { width: 320, height: 740 } })
    test('Jump to distinguishes same-title tasks with differing context', async ({ board }) => commandContext(board, true))
  })
}
