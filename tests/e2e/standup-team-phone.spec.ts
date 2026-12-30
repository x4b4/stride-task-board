import { test } from './helpers'
import { standupTeam } from './standup-team-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`a long stand-up keeps the active person visible on a phone (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await standupTeam(board, true)
  })
}
