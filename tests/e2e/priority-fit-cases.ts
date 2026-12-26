import AxeBuilder from '@axe-core/playwright'
import type { Locator, Page } from '@playwright/test'
import { card, expect } from './helpers'

async function fits(dialog: Locator) {
  const group = dialog.getByRole('radiogroup', { name: 'Priority' })
  await expect(group.getByRole('radio')).toHaveCount(3)
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  expect(await group.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  const panel = (await dialog.boundingBox())!
  for (const radio of await group.getByRole('radio').all()) {
    const box = (await radio.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(panel.x)
    expect(box.x + box.width).toBeLessThanOrEqual(panel.x + panel.width)
  }
  return group
}

async function choose(button: Locator, touch: boolean) {
  await button.scrollIntoViewIfNeeded()
  if (touch) await button.tap()
  else await button.press('Enter')
}

export async function createWithLowPriority(board: Page, touch: boolean) {
  if (touch) await board.getByRole('button', { name: /^New task/ }).tap()
  else await board.keyboard.press('c')
  const dialog = board.getByRole('dialog', { name: 'Create task' })
  await dialog.getByLabel('Task title').fill('Narrow priority check')
  const group = await fits(dialog)
  const low = group.getByRole('radio', { name: 'Low' })
  if (touch) expect((await low.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  await choose(low, touch)
  await expect(low).toHaveAttribute('aria-checked', 'true')
  await choose(dialog.getByRole('button', { name: 'Today', exact: true }), touch)
  await expect(dialog.getByLabel('Due date', { exact: true })).not.toHaveValue('')
  await fits(dialog)
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  expect((await new AxeBuilder({ page: board }).include('[role=dialog]').withTags(['wcag2a', 'wcag2aa']).analyze()).violations).toEqual([])
  await choose(dialog.getByRole('button', { name: 'Create task' }), touch)
  await expect(dialog).toHaveCount(0)
  await expect(card(board, 'Narrow priority check')).toHaveCount(1)
  await expect.poll(() => board.evaluate(() => JSON.parse(localStorage.getItem('stride-demo')!).tasks.find((t: { title: string }) => t.title === 'Narrow priority check')?.priority)).toBe('low')
  await expect.poll(() => board.evaluate(() => JSON.parse(localStorage.getItem('stride-demo')!).tasks.find((t: { title: string }) => t.title === 'Narrow priority check')?.due_date)).toMatch(/^\d{4}-\d{2}-\d{2}$/)
}

export async function drawerPriorityFits(board: Page, touch: boolean) {
  await choose(card(board, 'Design onboarding empty states'), touch)
  const drawer = board.getByRole('dialog', { name: 'Design onboarding empty states' })
  const group = await fits(drawer)
  const high = group.getByRole('radio', { name: 'High' })
  await choose(high, touch)
  await expect(high).toHaveAttribute('aria-checked', 'true')
  await expect.poll(() => board.evaluate(() => JSON.parse(localStorage.getItem('stride-demo')!).tasks.find((t: { title: string }) => t.title === 'Design onboarding empty states')?.priority)).toBe('high')
}
