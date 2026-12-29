import type { Page } from '@playwright/test'
import { card, expect } from './helpers'

const PARENT = 'Design onboarding empty states'
const press = (page: Page, phone: boolean, label: string) => {
  const target = page.getByRole('dialog').getByRole('button', { name: label, exact: true })
  return phone ? target.tap() : target.press('Enter')
}

export async function closeBeforeReload(board: Page, phone: boolean) {
  if (phone) await board.setViewportSize({ width: 320, height: 720 })
  const task = card(board, PARENT)
  if (phone) await task.tap()
  else await task.press('Enter')
  const panel = board.getByRole('dialog', { name: 'Task: ' + PARENT })
  await expect(panel).toBeVisible()
  await expect(board).toHaveURL(/#task=/)
  const address = board.url()
  // Hold the pending traversal, as a reload can happen before back's popstate.
  // Reload removes this replacement, so the app must recover with real history.
  await board.evaluate(() => {
    history.back = () => {}
  })
  await press(board, phone, 'Close')
  await expect(panel).toHaveCount(0)
  await expect(board).toHaveURL(address)
  await board.reload()
  await expect(board).not.toHaveURL(/#task=/)
  await expect(panel).toHaveCount(0)
  await expect(task).toBeVisible()

  // Forward remains a deliberate open, and a normal reload keeps it open.
  await board.goForward()
  await expect(board).toHaveURL(address)
  await expect(panel).toBeVisible()
  await board.reload()
  await expect(panel).toBeVisible()
  await press(board, phone, 'Close')
  await expect(panel).toHaveCount(0)
  await expect(board).not.toHaveURL(/#task=/)
}

export async function closeWithStaleAddress(board: Page, phone: boolean) {
  if (phone) await board.setViewportSize({ width: 320, height: 720 })
  const task = card(board, PARENT)
  if (phone) await task.tap()
  else await task.press('Enter')
  const panel = board.getByRole('dialog', { name: 'Task: ' + PARENT })
  await expect(panel).toBeVisible()
  const address = board.url()
  if (phone) await press(board, phone, 'Close')
  else await board.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
  await expect(board).not.toHaveURL(/#task=/)

  // Chrome can finish Back but reload the old URL with the board's history state.
  // Recreate that exact address/state combination, without relying on its timing.
  await board.evaluate((stale) => history.replaceState(null, '', stale), address)
  await board.reload()
  await expect(board).not.toHaveURL(/#task=/)
  await expect(panel).toHaveCount(0)

  // The old entry still belongs to Forward. Reloading a reopened task is normal.
  await board.goForward()
  await expect(board).toHaveURL(address)
  await expect(panel).toBeVisible()
  await board.reload()
  await expect(panel).toBeVisible()
  await press(board, phone, 'Close')
  await expect(panel).toHaveCount(0)
  await expect(board).not.toHaveURL(/#task=/)
  // An explicit open from the board is also not mistaken for a stale reload.
  if (phone) await task.tap()
  else await task.press('Enter')
  await expect(panel).toBeVisible()
  await board.reload()
  await expect(panel).toBeVisible()
}
