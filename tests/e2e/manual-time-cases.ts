import type { Page } from '@playwright/test'
import { card, expect } from './helpers'

export async function manualTime(board: Page, mobile = false) {
  const title = 'Weekly digest email'
  const open = async () => {
    const target = card(board, title)
    if (mobile) await target.tap()
    else {
      await target.focus()
      await board.keyboard.press('Enter')
    }
  }
  await open()
  const drawer = board.getByRole('dialog', { name: `Task: ${title}` })
  const time = drawer.getByRole('button', { name: 'Time needed: Not set' })
  const log = drawer.getByRole('button', { name: 'Log time', exact: true })
  if (mobile) await log.tap()
  else {
    await log.focus()
    await board.keyboard.press('Enter')
  }
  await board.getByLabel('Type a time').fill('45m')
  await board.keyboard.press('Enter')
  await expect(drawer.getByRole('button', { name: '45m spent' })).toBeVisible()
  await expect(time).toBeVisible()
  await drawer.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(card(board, title).getByTitle('45m spent')).toBeVisible()
  await expect(card(board, title).getByTitle('45m spent')).toContainText('45m spent')
  const goList = board.getByRole('button', { name: 'List view' })
  if (mobile) await goList.tap()
  else await goList.press('Enter')
  const row = board.getByRole('listitem').filter({ has: board.getByRole('button', { name: title, exact: true }) })
  await expect(row.getByTitle('45m spent')).toBeVisible()
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  const goBoard = board.getByRole('button', { name: 'Board view' })
  if (mobile) await goBoard.tap()
  else await goBoard.press('Enter')
  await open()
  // Adding an estimate keeps the actual time and the existing ratio display.
  if (mobile) await time.tap()
  else {
    await time.focus()
    await board.keyboard.press('Enter')
  }
  await board.getByRole('button', { name: '1h', exact: true }).click()
  await expect(drawer.getByRole('button', { name: '45m spent' })).toBeVisible()
  await expect(drawer.getByRole('button', { name: 'Time needed: 1h' })).toBeVisible()
  await expect(drawer.getByText('Sent every Monday morning:')).toBeVisible()
  await drawer.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(card(board, title)).toContainText('45m / 1h')
  await board.reload()
  await open()
  await drawer.getByRole('button', { name: '45m spent' }).click()
  await board.getByRole('button', { name: '2h', exact: true }).click()
  await expect(drawer.getByRole('button', { name: '2h spent' })).toBeVisible()
  await drawer.getByRole('button', { name: '2h spent' }).click()
  await board.getByRole('button', { name: 'Clear', exact: true }).click()
  await expect(log).toBeVisible()
  await expect(drawer.getByRole('button', { name: 'Time needed: 1h' })).toBeVisible()
  await drawer.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(card(board, title)).not.toContainText('2h spent')
}
