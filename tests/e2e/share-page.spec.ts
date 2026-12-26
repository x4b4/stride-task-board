import { test } from './helpers'
import { sharePage } from './share-page-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme })
    test('a shared page stays one task and keeps its source URL', async ({ board }) => sharePage(board))
  })
}
