import { test } from './helpers'
import { roundtrip, trelloNames } from './name-roundtrip-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`CSV and task links preserve names with punctuation (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await roundtrip(board, false)
  })
  test(`Trello imports exact punctuated names (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await trelloNames(board, false)
  })
}
