import { test } from './helpers'
import { deletedParent, failedRemoval, failedRestore, normalRestore, staleParent } from './step-undo-safety-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  for (const [name, scenario] of [
    ['keeps both if moving the checklist step fails', failedRemoval],
    ['keeps the new task if Undo cannot restore the step', failedRestore],
    ['keeps a newer saved checklist and the new task', staleParent],
    ['keeps the only copy if the parent was deleted', deletedParent],
    ['restores the old step and removes the new task on successful Undo', normalRestore],
  ] as const) {
    test(`a checklist promotion ${name} (${colorScheme})`, async ({ board }) => {
      await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
      await scenario(board, false)
    })
  }
}
