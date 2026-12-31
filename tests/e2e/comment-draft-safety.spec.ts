import { test } from './helpers'
import { commentDraftSafety } from './comment-draft-cases'

test('slow comment posts preserve edits and reopening', async ({ board }) => {
  await board.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await commentDraftSafety(board)
})
