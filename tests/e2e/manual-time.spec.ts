import { test } from './helpers'
import { manualTime } from './manual-time-cases'

test('record and correct time without starting Focus', async ({ board }) => {
  await board.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await manualTime(board)
})
