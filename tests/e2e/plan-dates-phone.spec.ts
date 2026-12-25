import { expect, test } from './helpers'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`plan for me fits a narrow phone (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.setViewportSize({ width: 320, height: 650 })
    await board.getByRole('button', { name: 'Calendar view' }).tap()
    await board.getByRole('button', { name: 'Plan for me' }).filter({ visible: true }).tap()
    const choice = board.getByRole('button', { name: '8h', exact: true })
    await expect(choice).toBeInViewport({ ratio: 1 })
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await choice.tap()
    await expect(board.getByText(/^1 task planned, /)).toBeVisible()
    await expect(board.getByRole('button', { name: 'Plan for me' })).toHaveCount(0)
  })
}
