import type { Page } from '@playwright/test'
import { card, expect } from './helpers'

export async function loggedSort(board: Page, mobile = false) {
  const activate = (target: ReturnType<Page['locator']>) => mobile ? target.tap() : target.press('Enter')
  for (const [title, minutes] of [['Weekly digest email', '45m'], ['Design onboarding empty states', '2h']] as const) {
    await activate(card(board, title))
    const drawer = board.getByRole('dialog', { name: `Task: ${title}` })
    await activate(drawer.getByRole('button', { name: 'Log time', exact: true }))
    await board.getByLabel('Type a time').fill(minutes)
    await board.keyboard.press('Enter')
    await expect(drawer.getByRole('button', { name: `${minutes} spent` })).toBeVisible()
    await activate(drawer.getByRole('button', { name: 'Close', exact: true }))
  }
  const list = board.getByRole('button', { name: 'List view' })
  await activate(list)
  await board.getByLabel('Group by').selectOption('none')
  const sort = board.getByLabel('Sort by')
  await sort.selectOption('logged')
  const rows = board.locator('li[data-row]')
  await expect(rows.nth(0)).toContainText('Design onboarding empty states')
  await expect(rows.nth(1)).toContainText('Weekly digest email')
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await board.reload()
  if (!(await sort.isVisible())) await activate(list)
  await expect(sort).toHaveValue('logged')
  await expect(rows.nth(0)).toContainText('Design onboarding empty states')
  await expect(rows.nth(1)).toContainText('Weekly digest email')
  // Removing a log updates the sort without changing the original board order.
  await activate(rows.nth(0).getByRole('button', { name: 'Design onboarding empty states', exact: true }))
  const drawer = board.getByRole('dialog', { name: 'Task: Design onboarding empty states' })
  await activate(drawer.getByRole('button', { name: '2h spent' }))
  await activate(board.getByRole('button', { name: 'Clear', exact: true }))
  await activate(drawer.getByRole('button', { name: 'Close', exact: true }))
  await expect(rows.nth(0)).toContainText('Weekly digest email')
}
