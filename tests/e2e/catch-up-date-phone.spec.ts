import { test } from './helpers'
import { catchUpExactDate } from './catch-up-date-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme, reducedMotion: 'reduce', timezoneId: 'Pacific/Kiritimati', viewport: { width: 320, height: 740 } })
    test('catch up accepts exact local dates on a narrow touch screen', async ({ board }) => catchUpExactDate(board, true))
  })
}
