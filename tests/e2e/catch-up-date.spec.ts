import { test } from './helpers'
import { catchUpExactDate } from './catch-up-date-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme, reducedMotion: 'reduce', timezoneId: 'Pacific/Kiritimati' })
    test('catch up accepts exact local dates, undo and native keyboard editing', async ({ board }) => catchUpExactDate(board, false))
  })
}
