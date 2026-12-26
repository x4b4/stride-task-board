import { test } from './helpers'
import { circularPlan, partialPlan } from './plan-blocked-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`calendar plans only tasks with a complete dependency chain on a narrow phone (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.setViewportSize({ width: 320, height: 650 })
    await partialPlan(board)
  })
  test(`calendar refuses circular waits on a narrow phone (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.setViewportSize({ width: 320, height: 650 })
    await circularPlan(board)
  })
}
