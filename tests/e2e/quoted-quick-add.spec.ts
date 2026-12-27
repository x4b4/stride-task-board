import { test } from './helpers'
import { quotedQuickAdd } from './quoted-quick-add-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`quoted names work in quick add and pasted lists (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await quotedQuickAdd(board, false)
  })
}
