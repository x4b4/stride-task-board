import { test } from './helpers'
import { scopedCopy } from './status-update-scope-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme, viewport: { width: 320, height: 650 } })
    test('a filtered status update copies only in-scope task titles', async ({ board }) => scopedCopy(board))
  })
}
