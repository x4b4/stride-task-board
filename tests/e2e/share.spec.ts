import { deflateRawSync } from 'node:zlib'
import AxeBuilder from '@axe-core/playwright'
import { card, column, expect, test } from './helpers'

test('selected tasks travel to someone else’s board in a link', async ({ board, browser }) => {
  await board.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await card(board, 'Fix drag flicker in Safari').click({ modifiers: ['ControlOrMeta'] })
  await board.getByRole('checkbox', { name: /Design onboarding empty states/ }).click()
  await board.getByRole('button', { name: 'Share' }).click()
  await expect(board.getByText('Anyone who opens it can add a copy of these 2 tasks.')).toBeVisible()
  const link = await board.evaluate(() => navigator.clipboard.readText())

  const context = await browser.newContext()
  const theirs = await context.newPage()
  await theirs.goto(link)
  const dialog = theirs.getByRole('dialog', { name: 'Shared with you' })
  await expect(dialog.getByRole('listitem').filter({ hasText: 'Fix drag flicker in Safari' })).toContainText('Leo Park')
  await expect(dialog.getByRole('textbox')).toHaveCount(0)
  expect((await new AxeBuilder({ page: theirs }).include('[role=dialog]').analyze()).violations).toEqual([])
  await dialog.getByRole('button', { name: 'Add 2 tasks' }).click()
  await expect(dialog).toBeHidden()
  await expect(card(theirs, 'Fix drag flicker in Safari')).toHaveCount(2)
  await expect(column(theirs, 'In Progress').getByRole('group').first()).toContainText('Fix drag flicker in Safari')
  // A reload doesn't offer them again.
  await theirs.reload()
  await expect(card(theirs, 'Fix drag flicker in Safari')).toHaveCount(2)
  await expect(dialog).toBeHidden()
  // Opened in a tab that already shows the board.
  await theirs.goto(link)
  await expect(dialog).toBeVisible()
  await theirs.keyboard.press('Escape')
  await theirs.goto(link.slice(0, -30))
  await expect(theirs.getByText('That link is damaged')).toBeVisible()
  await context.close()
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
