import { test } from './helpers'
import { standupTeam } from './standup-team-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`a long stand-up keeps the active person visible with the keyboard (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await standupTeam(board, false)
  })
}
