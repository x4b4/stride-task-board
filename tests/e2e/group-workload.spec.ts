import { expect, test } from './helpers'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`list groups add up their open work, and people can be compared (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.getByRole('button', { name: 'List view' }).click()
    const group = (name: string) => board.getByRole('region', { name, exact: true })
    const total = (name: string) => group(name).getByRole('img', { name: /estimated for/ })
    await expect(total('To Do')).toHaveText('3h+ est.')
    await expect(total('Done')).toHaveCount(0)
    await expect(board.locator('[data-workload]')).toHaveCount(0)

    await board.getByLabel('Group by').selectOption('person')
    await expect(total('Mia Lopez')).toHaveText('3h est.')
    await expect(total('Leo Park')).toHaveText('1.5h+ est.')
    await expect(total('Ava Chen')).toHaveCount(0)
    const width = (name: string) => group(name).locator('[data-workload] > span').evaluate((bar) => bar.getBoundingClientRect().width / bar.parentElement!.getBoundingClientRect().width)
    expect(await width('Mia Lopez')).toBeCloseTo(1, 1)
    expect(await width('Leo Park')).toBeCloseTo(0.5, 1)

    // Folded, it's a list of who has how much to do.
    await board.getByRole('button', { name: 'Collapse all groups' }).click()
    await expect(total('Mia Lopez')).toBeVisible()

    // One person has nobody to compare with.
    await board.getByLabel('Search tasks').filter({ visible: true }).fill('Fix drag flicker')
    await expect(total('Leo Park')).toHaveText('1.5h est.')
    await expect(board.locator('[data-workload]')).toHaveCount(0)
  })
}
