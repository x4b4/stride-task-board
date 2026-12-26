import { test } from './helpers'
import { isolatedDrafts, queuedShares, isolatedListDraft } from './new-task-draft-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme, viewport: { width: 320, height: 780 } })
    test('external new tasks do not inherit or clear a regular draft', async ({ board }) => isolatedDrafts(board))
    test('shared lists leave an ordinary list draft intact', async ({ board }) => isolatedListDraft(board))
    test('incoming shares wait for the open form, even with the same title', async ({ board }) => queuedShares(board))
  })
}
