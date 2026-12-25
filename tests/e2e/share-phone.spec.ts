import { deflateRawSync } from 'node:zlib'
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
