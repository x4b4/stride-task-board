import { expect, test } from './helpers'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`Today reveals the matching day in the mobile People calendar (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.setViewportSize({ width: 320, height: 720 })
    await board.clock.setFixedTime(new Date(2026, 5, 10, 12))
    await expect.poll(() => board.evaluate(() => localStorage.getItem('stride-demo'))).not.toBeNull()
    await board.evaluate(() => {
      const state = JSON.parse(localStorage.getItem('stride-demo')!)
      const task = state.tasks.find((t: { title: string }) => t.title === 'Fix drag flicker in Safari')
      task.due_date = '2026-06-10'
      localStorage.setItem('stride-demo', JSON.stringify(state))
    })
    await board.reload()
    await board.getByRole('button', { name: 'Calendar view' }).tap()
    await board.getByRole('button', { name: 'People', exact: true }).tap()
    await board.getByRole('button', { name: 'Previous week' }).tap()
    await board.getByRole('button', { name: 'Today', exact: true }).press('Enter')
    const leo = board.getByRole('region', { name: 'Leo Park' })
    await expect(leo).toContainText('Fix drag flicker in Safari')
    const date = leo.locator('[data-calendar-date="2026-06-10"]')
    await expect(date).toHaveText('Wed, Jun 10 · Today')
    await expect(date).toHaveAttribute('aria-current', 'date')
    await expect(date).toBeFocused()
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)

    // An empty filter must not focus the hidden desktop date heading.
    await board.getByLabel('Search tasks').filter({ visible: true }).fill('nothing like this')
    await board.getByRole('button', { name: 'Previous week' }).tap()
    const today = board.getByRole('button', { name: 'Today', exact: true })
    await today.press('Enter')
    await expect(today).toBeFocused()
    await expect(board.getByText('No matching tasks.').filter({ visible: true })).toBeVisible()
  })
}
