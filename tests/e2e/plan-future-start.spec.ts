import { test } from './helpers'
import { checkFuturePlan } from './plan-future-start-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`plan future start on desktop (${colorScheme})`, ({ board }) => checkFuturePlan(board, colorScheme, false))
}
