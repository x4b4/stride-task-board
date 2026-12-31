import { test } from './helpers'
import { selectedLogged } from './selected-logged-cases'

test('selected logged time is exact and deduplicated', async ({ board }) => {
  await board.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
  await selectedLogged(board)
})
