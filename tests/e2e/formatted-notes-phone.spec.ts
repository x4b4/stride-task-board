import AxeBuilder from '@axe-core/playwright'
import { card, expect, test } from './helpers'

test('formatted notes fit a phone and edit with a tap', async ({ board }) => {
  const title = 'Weekly digest email'
  await card(board, title).tap()
  const panel = board.getByRole('dialog', { name: `Task: ${title}` })
  await expect(panel.getByRole('listitem').filter({ hasText: 'Overdue' })).toBeVisible()
  await board.waitForTimeout(400) // The panel slides in.
  expect((await new AxeBuilder({ page: board }).analyze()).violations).toEqual([])
  await panel.getByText('Sent every Monday morning').tap()
  const box = panel.getByLabel('Add a description…')
  await box.fill('**Bold**\n```\n' + 'long '.repeat(60) + '\n```\n' + 'x'.repeat(300))
  await box.blur()
  await expect(panel.locator('strong', { hasText: 'Bold' })).toBeVisible()
  expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`code examples stay separate from steps on phone (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme })
    const title = 'Weekly digest email'
    await card(board, title).tap()
    const panel = board.getByRole('dialog', { name: `Task: ${title}` })
    await panel.getByRole('button', { name: 'Edit description' }).tap()
    const box = panel.getByLabel('Add a description…')
    const example = '- [x] Example\nRepeats every week\nTakes 2h'
    await box.fill('```\n' + example + '\n```\n\n- [ ] Actual step')
    await box.blur()
    await expect(panel.locator('pre')).toHaveText(example)
    const checklist = panel.getByRole('region', { name: 'Checklist' })
    await expect(checklist.getByRole('checkbox')).toHaveCount(1)
    await checklist.getByText('Actual step', { exact: true }).tap()
    await expect(checklist.getByRole('checkbox', { name: 'Actual step' })).toBeChecked()
    await expect(panel.locator('pre')).toHaveText(example)
    expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  })
}
