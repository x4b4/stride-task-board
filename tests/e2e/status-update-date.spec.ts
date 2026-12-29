import { test } from './helpers'
import { statusUpdateDate } from './status-update-date-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme, reducedMotion: 'reduce', timezoneId: 'America/Chicago' })
    test('pick an exact local start day for status updates with a keyboard', async ({ board }) => statusUpdateDate(board, false))
  })
}
