import { finishedTaskDates } from './finished-task-dates-cases'
import { test } from './helpers'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`phone shows recorded finish dates without clipping titles (${colorScheme})`, async ({ board }) => {
    await board.setViewportSize({ width: 320, height: 650 })
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await finishedTaskDates(board, true)
  })
}
