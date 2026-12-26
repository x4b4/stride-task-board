import { card, expect, test } from './helpers'
import { seedLoop } from './task-map-loop-fixture'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`task map circular waits are readable on a narrow phone (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.setViewportSize({ width: 320, height: 650 })
    await seedLoop(board)
    await card(board, 'Let people reorder labels').tap()
    const drawer = board.getByRole('dialog', { name: 'Let people reorder labels' })
    await drawer.getByRole('button', { name: 'Map', exact: true }).tap()
    const map = board.getByRole('dialog', { name: 'Task map' })
    await expect(map.getByText('Tasks marked Loop are waiting on each other.')).toBeVisible()
    await expect(map.getByRole('button', { name: 'Close' })).toBeInViewport({ ratio: 1 })
    const current = map.getByRole('button', { name: /^Let people reorder labels/ })
    await expect(current).toBeInViewport({ ratio: 0.85 })
    await expect(current.getByText('Loop', { exact: true })).toBeVisible()
    await expect(current).toContainText('Holds up 2')
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    expect(await current.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
    await current.tap()
    await expect(drawer.getByRole('button', { name: 'Stop waiting on Fix drag flicker in Safari' })).toBeVisible()
  })
}
