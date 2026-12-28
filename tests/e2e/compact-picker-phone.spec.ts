import { test } from './helpers'
import { compactPickers } from './compact-picker-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme, reducedMotion: 'reduce', viewport: { width: 320, height: 740 } })
    test('large task pickers search, keep selected chips and fit the form', async ({ board }) => compactPickers(board, true))
  })
}
