import { expect, test } from './helpers'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`find a task that fits the time you have (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    const cards = board.locator('[data-task]')
    await board.getByRole('region', { name: 'To Do column' }).getByRole('button', { name: 'Quick add' }).click()
    await board.getByLabel('New task title').fill('Reply to Sam ~15m')
    await board.getByLabel('New task title').press('Enter')
    await board.keyboard.press('Escape')
    await expect(cards).toHaveCount(9)

    const filter = board.getByRole('button', { name: /^Filter/ })
    await filter.press('Enter')
    const short = board.getByRole('checkbox', { name: '30 minutes or less', exact: true })
    await short.press('Space')
    await expect(cards).toHaveCount(1)
    await expect(cards).toContainText('Reply to Sam')
    await board.getByRole('checkbox', { name: 'Over 2 hours', exact: true }).check()
    await expect(cards).toHaveCount(2)
    await board.getByLabel('Save current search and filters').fill('Not medium')
    await board.getByLabel('Save current search and filters').press('Enter')
    await filter.press('Enter')
    await board.getByRole('button', { name: 'Remove filter: Over 2 hours' }).press('Enter')
    await expect(cards).toHaveCount(1)

    await board.reload()
    await filter.press('Enter')
    await board.getByRole('button', { name: 'Not medium', exact: true }).press('Enter')
    await expect(short).toBeChecked()
    await expect(cards).toHaveCount(2)
    await board.getByRole('button', { name: 'Clear filters' }).press('Enter')

    await board.keyboard.press('Escape')
    await board.getByRole('button', { name: 'List view' }).click()
    await board.getByLabel('Group by').selectOption('none')
    await board.getByLabel('Sort by').selectOption('shortest')
    const titles = board.getByRole('listitem').filter({ hasText: /Reply to Sam|Fix drag flicker|Design onboarding/ })
    await expect(titles).toHaveText([/Reply to Sam/, /Fix drag flicker/, /Design onboarding/])
  })
}
