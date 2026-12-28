import { test } from './helpers'
import { compactPickers } from './compact-picker-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme, reducedMotion: 'reduce' })
    test('large task pickers search, keep selected chips and fit the form', async ({ board }) => compactPickers(board, false))
  })
}
