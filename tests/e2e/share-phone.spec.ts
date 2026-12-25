import { deflateRawSync } from 'node:zlib'
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './helpers'
import { shareLink } from '../../src/lib/shareLink'
import type { Task } from '../../src/lib/types'

test('a shared link fits a phone and offers names the board doesn’t have', async ({ board }) => {
  const task: Task = { id: 'a', user_id: '', title: 'Water the plants', description: '- [ ] Fern', status: 'todo', priority: 'high', due_date: '2030-05-01', position: 0, created_at: '', updated_at: '', assignee_ids: ['m'], label_ids: [], comment_count: 0 }
  const link = await shareLink(board.url(), [task], [{ id: 'm', name: 'Sam Reed', color: '', created_at: '' }], [])
  await board.goto(link)
  const dialog = board.getByRole('dialog', { name: 'Shared with you' })
  await dialog.getByRole('button', { name: 'Add 1 person' }).tap()
  await expect(dialog.getByRole('listitem').first()).toContainText('Sam Reed')
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await dialog.getByRole('button', { name: 'Add 1 task' }).tap()
  await expect(board.getByRole('group', { name: 'Water the plants. Press Enter' })).toBeVisible()
})

test('an invalid compressed task share leaves the board intact', async ({ board }) => {
  const url = new URL(board.url())
  url.hash = 'add=' + deflateRawSync(',').toString('base64url')
  await board.goto(url.href)
  await expect(board.getByText('That link is damaged')).toBeVisible()
  await expect(board.getByRole('dialog', { name: 'Shared with you' })).toHaveCount(0)
  await expect(board.locator('[data-task]')).toHaveCount(8)
  expect(new URL(board.url()).hash).toBe('')
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`a share link is selectable on a narrow phone without a clipboard API (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.setViewportSize({ width: 320, height: 650 })
    await board.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { value: undefined }) })
    const title = 'Weekly digest email'
    await board.getByRole('button', { name: 'List view' }).tap()
    await board.getByRole('button', { name: 'Select', exact: true }).tap()
    await board.getByText(title, { exact: true }).tap()
    await board.getByRole('button', { name: 'Share' }).tap()
    const dialog = board.getByRole('dialog', { name: 'Share link' })
    const box = dialog.getByRole('textbox', { name: 'Share link' })
    await expect(box).toBeVisible()
    await expect(box).toHaveAttribute('readonly', '')
    expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
    const link = await box.inputValue()
    await dialog.getByRole('button', { name: 'Select link' }).tap()
    await expect.poll(() => box.evaluate((el: HTMLTextAreaElement) => [el.selectionStart, el.selectionEnd])).toEqual([0, link.length])
    expect((await new AxeBuilder({ page: board }).include('[role=dialog]').analyze()).violations).toEqual([])
    expect(new URL(link).hash).toMatch(/^#add=[\w-]+$/)
    await dialog.getByRole('button', { name: 'Done' }).tap()
    await expect(dialog).toBeHidden()
    await expect(board.getByText('1 selected')).toBeVisible()
    await board.goto(link)
    const preview = board.getByRole('dialog', { name: 'Shared with you' })
    await expect(preview.getByRole('list', { name: 'Tasks to add' }).locator(':scope > li')).toHaveCount(1)
    await expect(preview.getByRole('list', { name: 'Tasks to add' }).locator(':scope > li').first()).toContainText(title)
    await preview.getByRole('button', { name: 'Cancel' }).tap()
    await expect(preview).toBeHidden()
  })
}
