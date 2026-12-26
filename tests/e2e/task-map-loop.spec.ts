import AxeBuilder from '@axe-core/playwright'
import { card, expect, test } from './helpers'
import { seedLoop } from './task-map-loop-fixture'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the task map shows circular waits honestly and lets them be resolved (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await seedLoop(board)
    const title = 'Fix drag flicker in Safari'
    await card(board, title).press('Enter')
    const drawer = board.getByRole('dialog', { name: title })
    await drawer.getByRole('button', { name: 'Map' }).press('Enter')
    const map = board.getByRole('dialog', { name: 'Task map' })
    await expect(map.getByText('Tasks marked Loop are waiting on each other.')).toBeVisible()
    await expect(map.getByText('Loop', { exact: true })).toHaveCount(2)
    const flicker = map.getByRole('button', { name: /^Fix drag flicker/ })
    const reorder = map.getByRole('button', { name: /^Let people reorder labels/ })
    const digest = map.getByRole('button', { name: /^Weekly digest email/ })
    await expect(flicker).toContainText('Holds up 2')
    await expect(reorder).toContainText('Holds up 2')
    await expect(digest.getByText('Loop', { exact: true })).toHaveCount(0)
    await expect(flicker).toHaveAccessibleName(/circular wait.*Holds up 2.*waiting on Let people reorder labels/i)
    await expect(reorder).toHaveAccessibleName(/circular wait.*Holds up 2.*waiting on Fix drag flicker/i)
    expect((await new AxeBuilder({ page: board }).include('[aria-modal=true]').analyze()).violations).toEqual([])
    await flicker.press('Enter')
    await drawer.getByRole('button', { name: 'Stop waiting on Let people reorder labels' }).press('Enter')
    await expect(drawer.getByRole('button', { name: 'Waiting on: Nothing' })).toBeVisible()
    await drawer.getByRole('button', { name: 'Map' }).press('Enter')
    await expect(map.getByText('Loop', { exact: true })).toHaveCount(0)
    await expect(map.getByRole('listitem')).toHaveCount(3)
    await expect(flicker).toContainText('Holds up 2')
    await expect(reorder).toContainText('Holds up 1')
  })
}
