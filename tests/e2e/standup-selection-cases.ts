import type { Locator, Page } from '@playwright/test'
import { card, expect } from './helpers'

const HELD = 'Let people reorder labels'
const BLOCKER = 'Fix drag flicker in Safari'
const act = (board: Page, button: Locator) => board.viewportSize()!.width <= 320 ? button.tap() : button.click()

export async function startSelection(board: Page) {
  const menu = board.getByRole('button', { name: 'Open menu' })
  if (await menu.isVisible()) await act(board, menu)
  await act(board, board.getByRole('button', { name: 'Board options' }))
  const standup = board.getByRole('button', { name: 'Stand-up', exact: true })
  await expect(standup).toBeVisible()
  await act(board, standup)
  return board.getByRole('dialog', { name: 'Stand-up' })
}

export async function filteredWaiting(board: Page) {
  await board.getByLabel('Search tasks').filter({ visible: true }).fill('reorder labels')
  await expect(card(board, HELD)).toBeVisible()
  await expect(card(board, BLOCKER)).toHaveCount(0)
  const dialog = await startSelection(board)
  const waiting = dialog.locator('section').filter({ has: board.getByRole('heading', { name: 'Waiting', exact: true }) })
  await expect(dialog.getByRole('heading', { level: 2 })).toHaveText('Nobody')
  await expect(waiting).toContainText(HELD)
  await expect(waiting).toContainText('on 1 task outside selection')
  await expect(dialog.getByText(BLOCKER, { exact: false })).toHaveCount(0)
  await expect(dialog.locator('section').filter({ has: board.getByRole('heading', { name: 'Up next', exact: true }) })).not.toContainText(HELD)
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await board.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
}

export async function completeAndFilter(board: Page) {
  // List mode keeps the completion control and the filtered finished task on screen on a phone.
  await act(board, board.getByRole('button', { name: 'List view' }))
  await board.getByLabel('Search tasks').filter({ visible: true }).fill(BLOCKER)
  await act(board, board.getByRole('button', { name: `Mark “${BLOCKER}” as done` }))
  await expect(board.getByRole('button', { name: `Reopen “${BLOCKER}”` })).toBeVisible()
}

export async function finishedOnly(board: Page) {
  await completeAndFilter(board)
  const dialog = await startSelection(board)
  await expect(dialog.getByRole('heading', { level: 2 })).toHaveText('Leo Park')
  await expect(dialog.locator('section').filter({ hasText: 'Done since' })).toContainText(BLOCKER)
  await expect(dialog.getByRole('button', { name: 'Finish' })).toBeVisible()
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await act(board, dialog.getByRole('button', { name: 'Finish' }))
  await expect(dialog).toHaveCount(0)
}
