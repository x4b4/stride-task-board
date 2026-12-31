import AxeBuilder from '@axe-core/playwright'
import type { Locator, Page } from '@playwright/test'
import { expect } from './helpers'

export async function finishedWeekScroll(board: Page, phone: boolean) {
  await board.evaluate(() => {
    const store = JSON.parse(localStorage.getItem('stride-demo')!)
    const template = store.tasks[0]
    for (let week = 1; week <= 2; week++) {
      const date = new Date()
      date.setDate(date.getDate() - week * 7)
      const at = date.toISOString()
      for (let row = 0; row < 18; row++) {
        store.tasks.push({
          ...template,
          id: `finished-week-${week}-${row}`,
          title: `Week ${week} task ${row}`,
          status: 'done',
          created_at: at,
          updated_at: at,
          position: 100 + row,
          description: row === 0 ? 'Spent 45m' : row === 1 && week === 2 ? 'Spent 30m' : 'Takes 2h',
        })
      }
    }
    localStorage.setItem('stride-demo', JSON.stringify(store))
  })
  await board.reload()
  const act = async (locator: Locator) => {
    if (phone) await locator.tap()
    else await locator.press('Enter')
  }
  if (phone) await board.getByLabel('Open menu').tap()
  await act(board.getByRole('button', { name: '38 of 44 done' }))
  const dialog = board.getByRole('dialog', { name: 'Finished by week' })
  const weeks = dialog.getByRole('group', { name: 'Weeks' }).getByRole('button', { name: /^18 finished/ })
  await expect(weeks).toHaveCount(2)
  const earlier = weeks.first()
  const later = weeks.last()
  const list = dialog.getByRole('list')
  const offset = () => list.evaluate((el) => el.scrollTop)
  const bottom = async () => {
    await list.evaluate((el) => { el.scrollTop = el.scrollHeight })
    const scrolled = await offset()
    expect(scrolled).toBeGreaterThan(0)
    return scrolled
  }

  await act(earlier)
  await expect(earlier).toHaveAttribute('aria-pressed', 'true')
  await expect(list.getByRole('listitem')).toHaveCount(18)
  await expect(list.getByRole('listitem').first()).toHaveText(/^Week 2 task /)
  await expect(dialog.getByText('1h 15m logged on 2/18 tasks', { exact: true })).toBeVisible()
  await expect(list.getByRole('button', { name: 'Week 2 task 0 45m logged Date unknown', exact: true })).toBeVisible()
  await expect(list.getByRole('button', { name: 'Week 2 task 1 30m logged Date unknown', exact: true })).toBeVisible()
  await expect(list.getByRole('button', { name: 'Week 2 task 2 Date unknown', exact: true })).toBeVisible()
  const before = await bottom()
  // Reselecting the same week leaves the reader's position alone.
  await act(earlier)
  await expect.poll(offset).toBe(before)

  await act(later)
  await expect(later).toHaveAttribute('aria-pressed', 'true')
  await expect(list.getByRole('listitem')).toHaveCount(18)
  await expect(list.getByRole('listitem').first()).toHaveText(/^Week 1 task /)
  await expect(dialog.getByText('45m logged on 1/18 tasks', { exact: true })).toBeVisible()
  await expect(dialog.getByText('1h 15m logged on 2/18 tasks', { exact: true })).toHaveCount(0)
  await expect(list.getByRole('button', { name: 'Week 1 task 0 45m logged Date unknown', exact: true })).toBeVisible()
  await expect(list.getByRole('button', { name: 'Week 1 task 1 Date unknown', exact: true })).toBeVisible()
  await expect.poll(offset).toBe(0)
  if (!phone) await expect(later).toBeFocused()

  // Going back to another week starts its list at the start too.
  await bottom()
  await act(earlier)
  await expect(earlier).toHaveAttribute('aria-pressed', 'true')
  await expect(list.getByRole('listitem').first()).toHaveText(/^Week 2 task /)
  await expect(dialog.getByText('1h 15m logged on 2/18 tasks', { exact: true })).toBeVisible()
  await expect.poll(offset).toBe(0)
  if (!phone) await expect(earlier).toBeFocused()
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  expect((await new AxeBuilder({ page: board }).include('[role=dialog]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations).toEqual([])
}
