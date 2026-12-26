import { expect, test } from './helpers'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`on a phone, the week lists each person's tasks (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.setViewportSize({ width: 320, height: 720 })
    await board.clock.setFixedTime(new Date(2026, 5, 10, 12))
    await board.evaluate(() => localStorage.clear())
    await board.reload()
    await board.getByRole('button', { name: 'Calendar view' }).tap()
    await board.getByRole('button', { name: 'People', exact: true }).tap()
    const leo = board.getByRole('region', { name: 'Leo Park' })
    await expect(leo).toContainText('Tue, Jun 9')
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await leo.getByRole('button', { name: /^Fix drag flicker/ }).tap()
    await expect(board.getByRole('dialog', { name: 'Task: Fix drag flicker in Safari' })).toBeVisible()
  })
}
