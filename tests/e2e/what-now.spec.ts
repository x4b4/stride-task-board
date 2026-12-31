import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './helpers'
import { customBudget } from './what-now-custom-cases'
import { undoSkip } from './what-now-skip-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`what now picks tasks that fit and starts them in order (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.getByRole('button', { name: 'What now?' }).press('Enter')
    const dialog = board.getByRole('dialog', { name: 'What now?' })
    const rows = dialog.getByRole('listitem')
    await expect(dialog.getByRole('button', { name: '1h', exact: true })).toBeFocused()
    // The overdue bug needs 1h 30m, so it only appears once there is time for it.
    await expect(dialog.getByText('Fix drag flicker in Safari')).toHaveCount(0)
    await expect(dialog.getByRole('status')).toHaveText('2 tasks · 50m · 10m left')
    await dialog.getByRole('button', { name: '2h', exact: true }).press('Enter')
    await expect(rows.first()).toContainText('Fix drag flicker in Safari')
    await expect(rows.first()).toContainText('1h 30m')
    await expect(dialog.getByRole('status')).toHaveText('2 tasks · 1h 55m · 5m left')
    // This one waits on another task.
    await expect(dialog.getByText('Let people reorder labels')).toHaveCount(0)
    expect((await new AxeBuilder({ page: board }).include('[role=dialog]').withTags(['wcag2a', 'wcag2aa']).analyze()).violations).toEqual([])

    const titleOf = (at: number) => rows.nth(at).locator('p').first().innerText()
    const second = await titleOf(1)
    await dialog.getByRole('button', { name: `Not “${second}”` }).click()
    await expect(dialog.getByText(second)).toHaveCount(0)
    await expect(rows).toHaveCount(2)
    const titles = [await titleOf(0), await titleOf(1)]
    await dialog.getByRole('button', { name: 'Start', exact: true }).click()
    const focus = board.getByRole('dialog', { name: /^Focus: / })
    await expect(focus.getByRole('heading')).toHaveText(titles[0])
    await expect(focus.getByRole('timer')).toHaveText('90:00')
    await focus.getByRole('button', { name: /^Next: / }).click()
    await expect(focus.getByRole('heading')).toHaveText(titles[1])
  })
}

test('what now follows the search, says when nothing fits, and gives focus back', async ({ board }) => {
  await board.keyboard.press('/')
  await board.keyboard.type('flicker')
  const opener = board.getByRole('button', { name: 'What now?' })
  await opener.click()
  const dialog = board.getByRole('dialog', { name: 'What now?' })
  await expect(dialog.getByRole('status')).toHaveText('Nothing fits. Try more time.')
  await expect(dialog.getByRole('button', { name: 'Start', exact: true })).toHaveCount(0)
  await dialog.getByRole('button', { name: '4h', exact: true }).click()
  await expect(dialog.getByRole('status')).toHaveText('1 task · 1h 30m · 2h 30m left')
  await dialog.getByRole('button', { name: /^Not / }).press('Enter')
  await expect(dialog.getByRole('status')).toHaveText('Nothing left to pick.')
  await dialog.getByRole('button', { name: 'Start again' }).click()
  await expect(dialog.getByRole('listitem')).toHaveCount(1)
  await board.keyboard.press('Escape')
  await expect(opener).toBeFocused()
})

test('closing Catch up gives focus back too', async ({ board }) => {
  const opener = board.getByRole('button', { name: 'Catch up' })
  await opener.press('Enter')
  await expect(board.getByRole('dialog', { name: 'Catch up' })).toBeVisible()
  await board.keyboard.press('Escape')
  await expect(opener).toBeFocused()
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`what now accepts an exact custom budget (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await customBudget(board, false)
  })
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`what now can undo skipped suggestions (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await undoSkip(board, false)
  })
}
