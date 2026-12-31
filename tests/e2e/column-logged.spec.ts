import { test } from './helpers'
import { columnLogged } from './column-logged-cases'
for (const colorScheme of ['light', 'dark'] as const) {
  test(`column logged time sort in ${colorScheme}`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await columnLogged(board)
  })
}
