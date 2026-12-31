import { test } from './helpers'
import { commentDeleteThenReload, commentUndo } from './comment-undo-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`deleting a comment can be undone (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await commentUndo(board, true)
  })
}

test('a deleted comment stays deleted after a reload', async ({ board }) => {
  await commentDeleteThenReload(board)
})
