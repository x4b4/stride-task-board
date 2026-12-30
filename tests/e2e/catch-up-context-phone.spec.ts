import { test } from './helpers'
import { catchUpContext } from './catch-up-context-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`catch up task context on phone (${colorScheme})`, ({ board }) => catchUpContext(board, colorScheme, true))
}
