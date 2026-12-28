import { test } from './helpers'
import { compactDirectPeople } from './compact-direct-people-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme, reducedMotion: 'reduce', viewport: { width: 320, height: 740 } })
    test('direct people menu searches long lists and retains selected people', async ({ board }) => compactDirectPeople(board, true))
  })
}
