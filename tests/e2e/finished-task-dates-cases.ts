import AxeBuilder from '@axe-core/playwright'
import type { Locator, Page } from '@playwright/test'
import { expect } from './helpers'

export async function finishedTaskDates(board: Page, phone: boolean) {
  const { title, movedAt, createdAt, movedDay, createdDay } = await board.evaluate(() => {
    const store = JSON.parse(localStorage.getItem('stride-demo')!)
    const template = store.tasks[0]
    const previousWeek = new Date()
    previousWeek.setDate(previousWeek.getDate() - 14)
    // All three tasks fall in the same chart bucket. Keep dates local when
    // recording a finish near midnight; don't mistake later edits for a finish.
    const moved = new Date(previousWeek)
    moved.setHours(0, 5, 0, 0)
    const created = new Date(previousWeek)
    created.setHours(12, 0, 0, 0)
    const movedAt = moved.toISOString()
    const createdAt = created.toISOString()
    const title = 'Finish the complete set of accessibility and narrow-screen checks before releasing the changes'
    const task = (id: string, name: string, at: string) => ({
      ...template, id, title: name, status: 'done', created_at: at,
      updated_at: new Date().toISOString(), position: 100,
    })
    store.tasks.push(task('finished-created', 'Date example: added done', createdAt),
      { ...task('finished-moved', title, new Date(moved.getTime() - 864e5 * 28).toISOString()), description: 'Takes 2h\n\nSpent 1h 15m' },
      task('finished-unknown', 'Date example: history missing', createdAt))
    store.activity.push(
      { id: 'created-done', task_id: 'finished-created', kind: 'created', meta: { status: 'done' }, created_at: createdAt },
      { id: 'original-move', task_id: 'finished-moved', kind: 'status_changed', meta: { from: 'todo', to: 'done' }, created_at: new Date(moved.getTime() - 864e5 * 7).toISOString() },
      { id: 'reopened', task_id: 'finished-moved', kind: 'status_changed', meta: { from: 'done', to: 'todo' }, created_at: new Date(moved.getTime() - 864e5 * 6).toISOString() },
      { id: 'final-move', task_id: 'finished-moved', kind: 'status_changed', meta: { from: 'todo', to: 'done' }, created_at: movedAt },
    )
    localStorage.setItem('stride-demo', JSON.stringify(store))
    const day = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    return { title, movedAt, createdAt, movedDay: day(moved), createdDay: day(created) }
  })
  await board.reload()
  const act = (locator: Locator) => phone ? locator.tap() : locator.press('Enter')
  if (phone) await board.getByLabel('Open menu').tap()
  await act(board.getByRole('button', { name: '5 of 11 done' }))
  const dialog = board.getByRole('dialog', { name: 'Finished by week' })
  const week = dialog.getByRole('button', { name: /^3 finished/ })
  await act(week)
  await expect(week).toHaveAttribute('aria-pressed', 'true')
  const rows = dialog.getByRole('listitem')
  await expect(rows).toHaveCount(3)
  const movedRow = rows.filter({ hasText: title })
  const movedButton = movedRow.getByRole('button')
  await expect(movedButton).toHaveAccessibleName(`${title} 1h 15m logged Finished ${movedDay}`)
  await expect(movedRow.locator('time')).toHaveAttribute('datetime', movedAt)
  await expect(movedRow.locator('time')).toHaveText(`Finished ${movedDay}`)
  const createdRow = rows.filter({ hasText: 'Date example: added done' })
  await expect(createdRow.locator('time')).toHaveAttribute('datetime', createdAt)
  await expect(createdRow.locator('time')).toHaveText(`Finished ${createdDay}`)
  const missing = rows.filter({ hasText: 'Date example: history missing' })
  await expect(missing.getByText('Date unknown')).toBeVisible()
  await expect(missing.locator('time')).toHaveCount(0)
  // No clipped title or date, even for a narrow touch screen.
  expect(await movedButton.evaluate((button) => {
    const title = button.firstElementChild!
    const date = button.querySelector('time')!
    const text = title.getBoundingClientRect()
    const when = date.getBoundingClientRect()
    return title.scrollWidth <= title.clientWidth + 1 && title.scrollHeight <= title.clientHeight + 1 && text.right <= when.left
  })).toBe(true)
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  expect((await new AxeBuilder({ page: board }).include('[role=dialog]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations).toEqual([])
  await act(movedButton)
  await expect(dialog).toHaveCount(0)
  await expect(board.getByRole('dialog', { name: `Task: ${title}` })).toBeVisible()
}
