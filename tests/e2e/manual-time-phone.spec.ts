import { test } from './helpers'
import { manualTime } from './manual-time-cases'

test('record and correct time without Focus on a phone', async ({ board }) => {
  await board.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
  await board.setViewportSize({ width: 320, height: 720 })
  await manualTime(board, true)
})
