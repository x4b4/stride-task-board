import { test } from './helpers'
import { statusUpdateDate } from './status-update-date-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme, reducedMotion: 'reduce', timezoneId: 'Pacific/Kiritimati', viewport: { width: 320, height: 740 } })
    test('pick an exact local start day for status updates on a narrow touch screen', async ({ board }) => statusUpdateDate(board, true))
  })
}
