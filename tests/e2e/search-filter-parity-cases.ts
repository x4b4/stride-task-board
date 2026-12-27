import type { Page } from '@playwright/test'
import { card, expect } from './helpers'

export async function searchFilterParity(board: Page, phone: boolean) {
  if (phone) await board.setViewportSize({ width: 320, height: 800 })
  const search = board.getByRole('combobox', { name: 'Search tasks', exact: true })
  const options = board.getByRole('listbox', { name: 'Filters' })
  const cards = board.locator('[data-task]')
  const choose = async (label: string, group: string) => {
    const option = options.getByRole('option', { name: label + ' ' + group, exact: true })
    await expect(option).toBeVisible()
    if (group === 'Time needed') {
      const text = option.getByText(label, { exact: true })
      expect(await text.evaluate((el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true)
    }
    if (phone) {
      await options.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
      const box = (await options.boundingBox())!
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(board.viewportSize()!.width)
      expect((await option.boundingBox())!.height).toBeGreaterThanOrEqual(44)
      await option.tap()
    } else {
      await search.press('ArrowDown')
      await expect(option).toHaveAttribute('aria-selected', 'true')
      await search.press('Enter')
      await expect(search).toBeFocused()
    }
    await expect(board.getByRole('button', { name: 'Remove filter: ' + label, exact: true })).toBeVisible()
  }
  const remove = async (label: string) => {
    const chip = board.getByRole('button', { name: 'Remove filter: ' + label, exact: true })
    if (phone) await chip.tap()
    else await chip.press('Enter')
  }

  await search.fill('design open steps')
  await expect(options.getByRole('option')).toHaveCount(1)
  if (!phone) {
    // Enter without choosing must still leave this as a plain search.
    await search.press('Enter')
    await expect(search).toHaveValue('design open steps')
    await expect(board.getByRole('button', { name: 'Remove filter: Open steps' })).toHaveCount(0)
  }
  await choose('Open steps', 'Checklist')
  await expect(search).toHaveValue('design ')
  await expect(cards).toHaveCount(1)
  await expect(card(board, 'Design onboarding empty states')).toBeVisible()
  await remove('Open steps')

  // All five words of this time label should be consumed, not just its last words.
  await search.fill('fix 30 minutes to 2 hours')
  await expect(options.getByRole('option')).toHaveCount(1)
  await choose('30 minutes to 2 hours', 'Time needed')
  await expect(search).toHaveValue('fix ')
  await expect(cards).toHaveCount(1)
  await expect(card(board, 'Fix drag flicker in Safari')).toBeVisible()
  await remove('30 minutes to 2 hours')

  // These have the same internal id but belong to different filter groups.
  await search.fill('no checklist')
  await choose('No checklist', 'Checklist')
  await expect(cards).toHaveCount(6)
  await search.fill('no time set')
  await choose('No time set', 'Time needed')
  await expect(cards).toHaveCount(5)
  await expect(board.getByRole('button', { name: 'Remove filter: No checklist' })).toBeVisible()
  await expect(board.getByRole('button', { name: 'Remove filter: No time set' })).toBeVisible()
  await remove('No checklist')
  await expect(cards).toHaveCount(6)
  await remove('No time set')
  await expect(cards).toHaveCount(8)
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
}
