import { test } from './helpers'
import { filteredWaiting, finishedOnly } from './standup-selection-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme, viewport: { width: 320, height: 650 } })
    test('a filtered stand-up keeps blockers but hides outside titles', async ({ board }) => filteredWaiting(board))
    test('a finished-only selection can start a stand-up', async ({ board }) => finishedOnly(board))
  })
}
