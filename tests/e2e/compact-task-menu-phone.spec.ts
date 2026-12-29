import { test } from './helpers'
import { compactTaskMenu } from './compact-task-menu-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme, reducedMotion: 'reduce', viewport: { width: 320, height: 740 } })
    test('full task menu searches long people and label lists', async ({ board }) => compactTaskMenu(board, true))
  })
}
