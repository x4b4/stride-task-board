import { expect, test } from './helpers'
import { selectedLogged } from './selected-logged-cases'

test('selected logged time fits a small dark phone', async ({ board }) => {
  await board.setViewportSize({ width: 320, height: 720 })
  await board.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await selectedLogged(board, true)
})

test('board selection shows logged time only when the selected work has it', async ({ board }) => {
  await board.setViewportSize({ width: 320, height: 720 })
  await board.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
  await board.getByLabel('Change “Design onboarding empty states”').tap()
  await board.getByRole('button', { name: 'Select', exact: true }).tap()
  const bar = board.getByRole('group', { name: 'Selected tasks' })
  const logged = bar.getByRole('img', { name: /logged on/ })
  await expect(logged).toHaveCount(0)
  await board.getByRole('checkbox', { name: 'Fix drag flicker in Safari', exact: true }).tap()
  await expect(logged).toHaveText('40m logged (1/2)')
  await expect(logged).toHaveAccessibleName('40m logged on 1 of 2 selected tasks')
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await board.getByRole('checkbox', { name: 'Fix drag flicker in Safari', exact: true }).tap()
  await expect(logged).toHaveCount(0)
})
