import { expect, test } from './helpers'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`repeat menu scrolls and remains keyboard accessible in a short window (${colorScheme})`, async ({ board }) => {
    await board.setViewportSize({ width: 1024, height: 300 })
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.getByText('Weekly digest email', { exact: true }).click()
    const drawer = board.getByRole('dialog')
    const repeat = drawer.getByRole('button', { name: 'Repeat: Never' })
    await repeat.scrollIntoViewIfNeeded()
    await repeat.focus()
    await board.keyboard.press('Enter')
    const never = drawer.getByRole('button', { name: 'Never', exact: true })
    await expect(never).toBeFocused()
    const month = drawer.getByRole('button', { name: 'Every month' })
    await expect(month).toBeVisible()
    const fits = () => month.evaluate((el) => {
      const panel = el.parentElement!
      const scroll = panel.closest('.scrollbar-thin.overflow-y-auto')!
      const box = panel.getBoundingClientRect()
      const clip = scroll.getBoundingClientRect()
      return box.top >= clip.top - 1 && box.bottom <= clip.bottom + 1 && panel.scrollHeight > panel.clientHeight
    })
    await expect.poll(fits).toBe(true)
    // Keyboard focus can bring the last visible choice into the menu's own scroll area.
    for (let i = 0; i < 8 && !(await month.evaluate((el) => el === document.activeElement)); i++) {
      await board.keyboard.press('Tab')
      if (!(await drawer.getByRole('button', { name: 'Never', exact: true }).isVisible())) throw new Error('Menu unexpectedly closed')
    }
    await expect(month).toBeFocused()
    await expect(month).toBeInViewport({ ratio: 1 })
    await board.keyboard.press('Enter')
    await expect(drawer.getByRole('button', { name: 'Repeat: Every month' })).toBeVisible()
    await drawer.getByRole('button', { name: 'Repeat: Every month' }).focus()
    await board.keyboard.press('Enter')
    await board.keyboard.press('Escape')
    await expect(drawer.getByRole('button', { name: 'Repeat: Every month' })).toBeFocused()
  })
}
