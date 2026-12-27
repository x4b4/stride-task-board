import { test } from './helpers'
import { codeShare } from './code-share-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`search and share preserve literal code notes (${colorScheme})`, async ({ board, browser }) => {
    await codeShare(board, browser, false, colorScheme)
  })
}
