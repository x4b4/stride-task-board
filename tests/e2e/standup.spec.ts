import AxeBuilder from '@axe-core/playwright'
import { card, expect, test } from './helpers'

const start = async (board: import('@playwright/test').Page) => {
  await board.getByRole('button', { name: 'Board options' }).click()
  await board.getByRole('button', { name: 'Stand-up' }).click()
  return board.getByRole('dialog', { name: 'Stand-up' })
}

test('a stand-up goes round the team, one person at a time', async ({ board }) => {
  await board.emulateMedia({ reducedMotion: 'reduce' })
  const dialog = await start(board)
  const who = dialog.getByRole('heading', { level: 2 })
  await expect(who).toHaveText('Ava Chen')
  await expect(dialog.getByText('1 of 4')).toBeVisible()
  await expect(dialog.getByText(/^Stuck \d/)).toBeVisible()
  expect((await new AxeBuilder({ page: board }).include('[role=dialog]').withTags(['wcag2a', 'wcag2aa']).analyze()).violations).toEqual([])

  await board.keyboard.press('ArrowRight')
  await expect(who).toHaveText('Leo Park')
  await expect(dialog.getByText('Keep every guest’s data private')).toBeVisible()
  await expect(dialog.getByText('Fix drag flicker in Safari')).toBeVisible()
  await board.keyboard.press('ArrowLeft')
  await expect(who).toHaveText('Ava Chen')
  await dialog.getByRole('button', { name: 'Nobody' }).click()
  await expect(who).toHaveText('Nobody')
  await expect(dialog.getByText('on Fix drag flicker in Safari')).toBeVisible()
  await dialog.getByRole('button', { name: 'Finish' }).click()
  await expect(dialog).toHaveCount(0)
})

test('opening a task keeps your place in the stand-up', async ({ board }) => {
  const dialog = await start(board)
  await dialog.getByRole('button', { name: 'Next' }).press('Enter')
  await dialog.getByRole('button', { name: /Fix drag flicker/ }).click()
  await expect(board.getByRole('dialog')).toHaveCount(1)
  await expect(dialog).toHaveCount(0)
  await board.keyboard.press('Escape')
  await expect(dialog.getByRole('heading', { level: 2 })).toHaveText('Leo Park')
  // Finished during the meeting, so it moves across.
  await board.keyboard.press('Escape')
  await expect(board.getByRole('dialog')).toHaveCount(0)
  await card(board, 'Fix drag flicker in Safari').getByRole('button', { name: /^Mark / }).click()
  await start(board)
  await dialog.getByRole('button', { name: 'Leo Park' }).click()
  await expect(dialog.locator('section').filter({ hasText: 'Done since' })).toContainText('Fix drag flicker in Safari')
})

test('a stand-up follows the filters', async ({ board }) => {
  await board.keyboard.press('/')
  await board.keyboard.type('shortcuts')
  const dialog = await start(board)
  await expect(dialog.getByRole('group', { name: 'Team' }).getByRole('button')).toHaveCount(2)
  await expect(dialog.getByText('1 of 2')).toBeVisible()
})
