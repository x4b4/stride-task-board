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
