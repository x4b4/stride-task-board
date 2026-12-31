import type { Locator, Page } from '@playwright/test'
import { card, expect, test } from './helpers'

async function cancelHeld(page: Page, target: Locator, dragged: Locator, x: number, y: number) {
  const box = (await target.boundingBox())!
  await page.mouse.move(box.x + x, box.y + y)
  await page.mouse.down()
  await page.mouse.move(box.x + x + 12, box.y + y + 1, { steps: 4 })
  await expect(dragged).toHaveClass(/opacity-40/)
  await page.keyboard.press('Escape')
  await expect(dragged).not.toHaveClass(/opacity-40/)
  // Releasing the pointer after Escape must remain a cancelled gesture,
  // even after the drag library stops suppressing clicks.
  await page.waitForTimeout(150)
  await page.mouse.up()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await target.click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await target.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
}

test('releasing a cancelled board card does not open it', async ({ board }) => {
  const task=card(board,'Weekly digest email')
  await cancelHeld(board,task,task,90,14)
})

test('releasing a cancelled row-board card does not open it', async ({ board }) => {
  await board.getByRole('button',{name:'Board options'}).click()
  await board.getByRole('button',{name:'Board in rows'}).click()
  const task=card(board,'Weekly digest email')
  await cancelHeld(board,task,task,90,14)
})

test('releasing a cancelled calendar card does not open it', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026,5,10,9))
  await page.goto('/')
  await page.getByRole('button',{name:'Calendar view'}).click()
  const task=page.locator('[data-day="2026-06-09"]').getByRole('button',{name:/Fix drag flicker in Safari/})
  await expect(task).toBeVisible()
  await cancelHeld(page,task,task.locator('..'),20,10)
})

test('releasing a cancelled People calendar card does not open it', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 5, 10, 9))
  await page.goto('/')
  await page.getByRole('button', { name: 'Calendar view' }).click()
  await page.getByRole('button', { name: 'People', exact: true }).click()
  const task = page.locator('[data-person-day="Leo Park, 2026-06-09"]').getByRole('button', { name: /Fix drag flicker in Safari/ })
  await expect(task).toBeVisible()
  await cancelHeld(page, task, task.locator('..'), 20, 10)
})
