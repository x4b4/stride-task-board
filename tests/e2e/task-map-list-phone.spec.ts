import { test } from './helpers'
import { taskMapList } from './task-map-list-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme, reducedMotion: 'reduce', viewport: { width: 320, height: 650 } })
    test('task map offers a compact direct dependency list', async ({ board }) => taskMapList(board, true))
  })
}
