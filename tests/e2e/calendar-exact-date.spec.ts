import { calendarExactDate } from './calendar-exact-date-cases'
import { test } from './helpers'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`calendar jumps to exact dates in every span (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await calendarExactDate(board, false)
  })
}
