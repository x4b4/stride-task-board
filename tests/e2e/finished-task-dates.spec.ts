import { finishedTaskDates } from './finished-task-dates-cases'
import { test } from './helpers'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`finished tasks show recorded dates without clipping titles (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await finishedTaskDates(board, false)
  })
}
