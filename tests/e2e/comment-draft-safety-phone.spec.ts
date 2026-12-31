import { test } from './helpers'
import { commentDraftSafety } from './comment-draft-cases'

test('slow comment posts preserve edits and reopening on a phone', async ({ board }) => {
  await board.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
  await board.setViewportSize({ width: 320, height: 720 })
  await commentDraftSafety(board, true)
})
