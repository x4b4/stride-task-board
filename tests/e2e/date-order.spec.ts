import { dateOrder, dateOrderMultiple } from './date-order-cases'
import { test } from './helpers'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`tasks due before what they wait on can be put in order (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await dateOrder(board)
  })
  test(`moving dates respects every dated prerequisite (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await dateOrderMultiple(board, false)
  })
}
