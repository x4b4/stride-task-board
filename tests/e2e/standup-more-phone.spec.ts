import { test } from './helpers'
import { standupMore } from './standup-more-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme, reducedMotion: 'reduce', viewport: { width: 320, height: 650 } })
    test('reveal the remaining upcoming tasks and keep the person and expansion on return', async ({ board }) => standupMore(board, true))
  })
}
