import AxeBuilder from '@axe-core/playwright'
import type { Locator, Page } from '@playwright/test'
import { expect } from './helpers'
import { start } from './status-update-scope-cases'

export async function statusUpdateDate(board: Page, phone: boolean) {
  const dates = await board.evaluate(() => {
    const day = (offset: number) => {
      const date = new Date()
      date.setDate(date.getDate() + offset)
      date.setHours(0, 0, 0, 0)
      return date
    }
    const localISO = (date: Date) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    const example = state.tasks[0]
    const add = (id: string, title: string, date: Date, status = 'done') => state.tasks.push({
      ...example, id, title, status, assignee_ids: [], label_ids: [], description: null, due_date: null,
      created_at: date.toISOString(), updated_at: date.toISOString(),
    })
    add('report-recent', 'Report fixture recent', day(0))
    add('report-edge', 'Report fixture exact start', day(-10))
    add('report-before', 'Report fixture one second before', new Date(day(-10).getTime() - 1000))
    add('report-outside', 'Outside report selection', day(-5))
    add('report-active', 'Report fixture active', day(-20), 'in_progress')
    localStorage.setItem('stride-demo', JSON.stringify(state))
    return { start: localISO(day(-10)), today: localISO(day(0)), future: localISO(day(1)) }
  })
  await board.reload()
  await board.getByLabel('Search tasks').filter({ visible: true }).fill('Report fixture')
  const snapshot = await board.evaluate(() => localStorage.getItem('stride-demo'))
  const dialog = await start(board)
  const act = (button: Locator) => phone ? button.tap() : button.press('Enter')
  const pick = dialog.getByRole('button', { name: 'Pick a date' })
  const custom = dialog.getByRole('button', { name: /^Since [A-Za-z]{3} \d+, \d{4}$/ })
  const date = dialog.getByLabel('Start date', { exact: true })
  const apply = dialog.getByRole('button', { name: 'Apply', exact: true })
  const recent = 'Done\n- Report fixture recent\n\nIn progress\n- Report fixture active'
  const exact = 'Done\n- Report fixture recent\n- Report fixture exact start\n\nIn progress\n- Report fixture active'
  const text = dialog.getByLabel('Update text')
  await expect(dialog.getByText('Matching tasks only')).toBeVisible()
  await expect(text).toHaveValue(recent)
  await expect(pick).toHaveAttribute('aria-expanded', 'false')
  if (phone) expect((await pick.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  await text.fill('My edited report')
  const day = dialog.getByRole('button', { name: /^Since (Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)$/ })
  await expect(day).toHaveAttribute('aria-pressed', 'true')
  await act(day)
  await expect(text).toHaveValue('My edited report')
  await act(pick)
  await expect(date).toHaveAttribute('max', dates.today)
  await expect(apply).toBeDisabled()
  if (!phone) await expect(date).toBeFocused()
  await date.fill(dates.future)
  await expect(apply).toBeDisabled()
  await expect(date).toHaveAttribute('aria-invalid', 'true')
  await expect(text).toHaveValue('My edited report')
  await act(pick)
  await expect(date).toHaveCount(0)
  await expect(text).toHaveValue('My edited report')

  await act(pick)
  await date.fill(dates.start)
  await expect(apply).toBeEnabled()
  await expect(text).toHaveValue('My edited report')
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  expect((await new AxeBuilder({ page: board }).include('[aria-label="Status update"]').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()).violations).toEqual([])
  await act(apply)
  await expect(text).toHaveValue(exact)
  await expect(custom).toHaveAttribute('aria-expanded', 'false')
  await expect(dialog.getByRole('button', { name: 'Last 7 days' })).toHaveAttribute('aria-pressed', 'false')
  if (!phone) await expect(custom).toBeFocused()

  // Capture exactly what would be copied, in this fictional board only.
  await board.evaluate(() => {
    Object.defineProperty(window, '__dateCopies', { value: [] })
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      writeText: async (value: string) => { (window as unknown as { __dateCopies: string[] }).__dateCopies.push(value) },
    } })
  })
  await act(dialog.getByRole('button', { name: 'Copy', exact: true }))
  await expect(dialog.getByRole('button', { name: 'Copied' })).toBeVisible()
  expect(await board.evaluate(() => (window as unknown as { __dateCopies: string[] }).__dateCopies)).toEqual([exact])

  await text.fill('Keep these edits')
  await act(custom)
  await expect(date).toHaveValue(dates.start)
  await act(apply)
  await expect(text).toHaveValue('Keep these edits')
  const week = dialog.getByRole('button', { name: 'Last 7 days' })
  await act(week)
  await expect(text).toHaveValue(recent)
  await text.fill('My weekly report')
  await act(week)
  await expect(text).toHaveValue('My weekly report')
  // Reselecting the active preset also closes an unfinished date picker.
  await act(pick)
  await date.fill(dates.start)
  await act(week)
  await expect(date).toHaveCount(0)
  await expect(text).toHaveValue('My weekly report')
  await act(day)
  await expect(text).toHaveValue(recent)
  await expect(pick).toBeVisible()
  await act(pick)
  await date.fill(dates.today)
  await act(apply)
  await expect(text).toHaveValue(recent)
  expect(await board.evaluate(() => localStorage.getItem('stride-demo'))).toBe(snapshot)
  await board.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
}
