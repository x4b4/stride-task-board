import { expect, test } from './helpers'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`focusing on several tasks fits a narrow phone (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.setViewportSize({ width: 320, height: 650 })
    await board.getByRole('button', { name: 'List view' }).tap()
    await board.getByRole('button', { name: 'Select', exact: true }).tap()
    for (const title of ['Fix drag flicker in Safari', 'Keyboard shortcuts for the whole board']) await board.getByText(title, { exact: true }).tap()
    await board.getByRole('button', { name: 'Focus', exact: true }).tap()
    const focus = board.getByRole('dialog', { name: /^Focus: / })
    await expect(focus.getByText('1 of 2', { exact: true })).toBeVisible()
    const next = focus.getByRole('button', { name: /^Next: / })
    await next.scrollIntoViewIfNeeded()
    expect(await focus.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
    await next.tap()
    await expect(focus.getByText('2 of 2', { exact: true })).toBeVisible()
    await focus.getByRole('button', { name: 'Close' }).tap()
    await expect(focus).toHaveCount(0)
  })
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`a completion toast cannot cover the next task's controls at the end of a narrow phone (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.setViewportSize({ width: 320, height: 650 })
    await board.getByRole('button', { name: 'List view' }).tap()
    await board.getByRole('button', { name: 'Select', exact: true }).tap()
    for (const title of ['Fix drag flicker in Safari', 'Keyboard shortcuts for the whole board', 'Let people reorder labels']) {
      await board.getByText(title, { exact: true }).tap()
    }
    await board.getByRole('button', { name: 'Focus', exact: true }).tap()
    const focus = board.getByRole('dialog', { name: /^Focus: / })
    await expect(focus.getByText('1 of 3', { exact: true })).toBeVisible()
    await focus.getByRole('button', { name: /^Next: / }).tap()
    await expect(focus.getByText('2 of 3', { exact: true })).toBeVisible()
    await focus.getByRole('button', { name: 'Mark done' }).tap()
    await expect(focus.getByText('3 of 3', { exact: true })).toBeVisible()
    const toast = board.locator('[data-sonner-toast]').filter({ hasText: 'Task completed' }).first()
    await expect(toast).toBeVisible()
    await expect(toast.getByRole('button', { name: 'Undo' })).toBeVisible()
    // Scroll to the end as on a phone. Keep the toast present, simulating touch hover.
    await toast.hover()
    const mark = focus.getByRole('button', { name: 'Mark done' })
    await expect.poll(async () => {
      await focus.evaluate((el) => { el.scrollTop = el.scrollHeight })
      return mark.evaluate((el) => {
        const box = el.getBoundingClientRect()
        return el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))
      })
    }).toBe(true)
    await expect(toast).toBeVisible()
    await mark.tap()
    await expect(focus).toHaveCount(0)
  })
}
