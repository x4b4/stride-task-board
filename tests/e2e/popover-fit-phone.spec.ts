import { expect, test } from './helpers'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`repeat menu opens inside the visible phone drawer (${colorScheme})`, async ({ board }) => {
    await board.setViewportSize({ width: 320, height: 480 })
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.getByText('Weekly digest email', { exact: true }).tap()
    const drawer = board.getByRole('dialog')
    const repeat = drawer.getByRole('button', { name: 'Repeat: Never' })
    await repeat.scrollIntoViewIfNeeded()
    // Put the trigger near the lower edge of its scrolling drawer, where opening
    // downwards would hide the final choices. The user can reach this by scrolling.
    const room = await repeat.evaluate((el) => {
      const scroll = el.closest('.overflow-y-auto') as HTMLElement
      scroll.scrollTop += el.getBoundingClientRect().bottom - (scroll.getBoundingClientRect().bottom - 24)
      return { above: el.getBoundingClientRect().top - scroll.getBoundingClientRect().top, below: scroll.getBoundingClientRect().bottom - el.getBoundingClientRect().bottom }
    })
    expect(room.above).toBeGreaterThan(240)
    expect(room.below).toBeLessThan(100)
    await repeat.tap()
    const month = drawer.getByRole('button', { name: 'Every month' })
    await expect(month).toBeInViewport({ ratio: 1 })
    await expect(drawer.getByRole('button', { name: 'Never', exact: true })).toBeInViewport({ ratio: 1 })
    await month.tap()
    await expect(drawer.getByRole('button', { name: 'Repeat: Every month' })).toBeVisible()
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })
}
