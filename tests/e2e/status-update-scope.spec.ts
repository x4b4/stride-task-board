import { test } from './helpers'
import { scopedCopy } from './status-update-scope-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme })
    test('a filtered status update copies only in-scope task titles', async ({ board }) => scopedCopy(board))
  })
}

test('a mixed update retains the selected blocker title and counts the other', async ({ board }) => scopedCopy(board, true))
