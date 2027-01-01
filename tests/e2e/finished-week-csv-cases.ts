import AxeBuilder from '@axe-core/playwright'
import { readFile } from 'node:fs/promises'
import type { Locator, Page } from '@playwright/test'
import { expect } from './helpers'

export async function finishedWeekCsv(board: Page, phone: boolean) {
  const date = await board.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    const base = { ...state.tasks[0], status: 'done', description: null, assignee_ids: [], label_ids: [], comment_count: 0 }
    const day = new Date()
    day.setDate(day.getDate() - 14)
    day.setHours(0, 5, 0, 0)
    const other = new Date(day)
    other.setDate(other.getDate() + 7)
    const add = (id: string, title: string, description: string | null, at: Date, known: boolean, status = 'done') => {
      const stamp = at.toISOString()
      state.tasks.push({ ...base, id, title, description, status, created_at: stamp, updated_at: stamp })
      if (known) state.activity.push({ id: `activity-${id}`, task_id: id, kind: 'created', meta: { status: 'done' }, created_at: stamp })
    }
    add('weekly-both', 'Weekly CSV: budget, "approved"', 'Takes 2h\nSpent 45m\nPrivate notes\nWaiting on #outside-private-id', day, true)
    add('weekly-unknown', '=Weekly CSV: logged only', 'Spent 1h 15m', day, false)
    add('weekly-estimate', 'Weekly CSV: estimate only', 'Takes 30m', day, true)
    add('weekly-next', 'Weekly CSV: next week', 'Spent 5m', other, true)
    add('outside-private-id', 'Private task title', 'Spent 10m', day, true)
    add('weekly-open', 'Weekly CSV: still open', 'Spent 10m', day, false, 'todo')
    localStorage.setItem('stride-demo', JSON.stringify(state))
    const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    return { day: iso(day), other: iso(other) }
  })
  await board.reload()
  const act = async (locator: Locator) => {
    await locator.scrollIntoViewIfNeeded()
    if (phone) await locator.tap()
    else await locator.press('Enter')
  }
  // Keep unrelated tasks and an unfinished matching task outside the report.
  await board.getByRole('combobox', { name: 'Search tasks' }).filter({ visible: true }).fill('Weekly CSV')
  await expect(board.getByText(/^5 matches/)).toBeVisible()
  if (phone) await act(board.getByLabel('Open menu'))
  await act(board.getByTitle('Finished by week', { exact: true }).filter({ visible: true }))
  const dialog = board.getByRole('dialog', { name: 'Finished by week' })
  const weeks = dialog.getByRole('group', { name: 'Weeks' })
  const csv = dialog.getByRole('button', { name: 'CSV export for this week', exact: true })
  await expect(csv).toHaveCount(0) // This week has no matching completed tasks.
  await act(weeks.getByRole('button', { name: /^3 finished/ }))
  await expect(dialog.getByRole('listitem')).toHaveCount(3)
  await expect(csv).toBeEnabled()
  const before = await board.evaluate(() => localStorage.getItem('stride-demo'))
  const downloadCsv = async () => {
    const [download] = await Promise.all([board.waitForEvent('download'), act(csv)])
    const filename = download.suggestedFilename()
    expect(filename).toMatch(/^stride-finished-\d{4}-\d{2}-\d{2}\.csv$/)
    return { filename, text: await readFile((await download.path())!, 'utf8') }
  }
  const first = await downloadCsv()
  const rows = first.text.replace(/^\uFEFF/, '').trim().split('\r\n')
  expect(rows).toHaveLength(4)
  expect(rows[0]).toBe('"Title","Finished date","Estimated minutes","Logged minutes (task total)"')
  expect(rows.slice(1).sort()).toEqual([
    `"Weekly CSV: budget, ""approved""","${date.day}","120","45"`,
    '"\'=Weekly CSV: logged only","","","75"',
    `"Weekly CSV: estimate only","${date.day}","30",""`,
  ].sort())
  expect(first.text).not.toContain('Private')
  expect(first.text).not.toContain('outside-private-id')
  expect(first.text).not.toContain('next week')
  expect(first.text).not.toContain('still open')
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  expect((await new AxeBuilder({ page: board }).include('[role=dialog]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations).toEqual([])

  await act(weeks.getByRole('button', { name: /^1 finished/ }))
  await expect(dialog.getByRole('listitem')).toHaveCount(1)
  const second = await downloadCsv()
  expect(second.filename).not.toBe(first.filename)
  expect(second.text.replace(/^\uFEFF/, '')).toBe(
    '"Title","Finished date","Estimated minutes","Logged minutes (task total)"\r\n' +
    `"Weekly CSV: next week","${date.other}","","5"\r\n`
  )
  expect(await board.evaluate(() => localStorage.getItem('stride-demo'))).toBe(before)
}
