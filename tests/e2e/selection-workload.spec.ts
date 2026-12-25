import { expect, test } from './helpers'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`selected tasks total only visible unfinished work (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.getByRole('button', { name: 'List view' }).press('Enter')
    await board.getByLabel('Group by').selectOption('person')
    await board.getByRole('button', { name: 'Select', exact: true }).press('Enter')
    const bar = board.getByRole('group', { name: 'Selected tasks' })
    const total = bar.getByRole('img', { name: /estimated for/ })
    const tick = (title: string) => board.getByRole('checkbox', { name: title, exact: true }).first()
    await expect(total).toHaveCount(0)
    await tick('Design onboarding empty states').press('Space')
    await expect(total).toHaveText('3h est.')
    await tick('Fix drag flicker in Safari').press('Space')
    await expect(total).toHaveAccessibleName('4h 30m estimated for 2 of 2 open tasks')
    const shared = 'Keyboard shortcuts for the whole board'
    await tick(shared).press('Space')
    await expect(board.getByRole('checkbox', { name: shared }).last()).toBeChecked()
    await expect(total).toHaveText('4.5h+ est.')
    await expect(total).toHaveAccessibleName('4h 30m estimated for 2 of 3 open tasks; more time not estimated')
    await tick('Pick a name and draw the logo').press('Space')
    await expect(bar.getByRole('status')).toHaveText('4 selected')
    await expect(total).toHaveAccessibleName('4h 30m estimated for 2 of 3 open tasks; more time not estimated')

    const search = board.getByLabel('Search tasks').filter({ visible: true })
    await search.fill('Fix drag flicker')
    await expect(bar.getByRole('status')).toHaveText('1 selected')
    await expect(total).toHaveText('1.5h est.')
    await tick('Fix drag flicker in Safari').press('Space')
    await expect(total).toHaveCount(0)
    await search.fill('')
    await bar.getByRole('button', { name: 'Done', exact: true }).press('Enter')
    await expect(bar).toHaveCount(0)
  })
}
