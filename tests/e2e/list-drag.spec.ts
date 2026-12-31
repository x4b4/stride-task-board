import type { Locator, Page } from '@playwright/test'
import { expect, test } from './helpers'

const group = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
const row = (page: Page, name: string, title: string) => group(page, name).getByRole('listitem').filter({ hasText: title })

async function pickUp(page: Page, from: Locator) {
  const box = (await from.boundingBox())!
  await page.mouse.move(box.x + 220, box.y + 20)
  await page.mouse.down()
  await page.mouse.move(box.x + 230, box.y + 34, { steps: 4 })
}
async function dropOn(page: Page, to: Locator) {
  const box = (await to.boundingBox())!
  await page.mouse.move(box.x + Math.min(230, box.width / 2), box.y + 15, { steps: 10 })
  await page.mouse.up()
}

test('drag a list row to another group', async ({ board }) => {
  await board.getByRole('button', { name: 'List view' }).click()
  const title = 'Interview five people'
  await pickUp(board, row(board, 'To Do', title))
  await dropOn(board, group(board, 'In Progress'))
  await expect(row(board, 'In Progress', title)).toBeVisible()
  await expect(board.getByRole('dialog')).toHaveCount(0) // dragging doesn't open the task
  await board.getByRole('button', { name: 'Undo' }).first().click()
  await expect(row(board, 'To Do', title)).toBeVisible()

  // From one person to another, and Esc lets go without changing anything.
  await board.getByLabel('Group by').selectOption('person')
  await pickUp(board, row(board, 'Mia Lopez', 'Design onboarding'))
  await board.keyboard.press('Escape')
  await board.mouse.up()
  await expect(row(board, 'Mia Lopez', 'Design onboarding')).toBeVisible()
  await pickUp(board, row(board, 'Mia Lopez', 'Design onboarding'))
  await dropOn(board, group(board, 'Leo Park'))
  await expect(row(board, 'Leo Park', 'Design onboarding')).toBeVisible()
  await expect(row(board, 'Mia Lopez', 'Design onboarding')).toHaveCount(0)

  // A group with no tasks shows up as somewhere to drop.
  await board.getByLabel('Search tasks').filter({ visible: true }).fill('Weekly digest')
  await board.getByLabel('Group by').selectOption('status')
  await expect(board.locator('[data-empty-spot]')).toHaveCount(0)
  await pickUp(board, row(board, 'In Review', 'Weekly digest'))
  await dropOn(board, board.locator('[data-empty-spot]').filter({ hasText: 'Done' }))
  await expect(row(board, 'Done', 'Weekly digest')).toBeVisible()
  await expect(board.locator('[data-empty-spot]')).toHaveCount(0)
})

test('releasing a cancelled drag does not open a task', async ({ board }) => {
  await board.getByRole('button', { name: 'List view' }).click()
  await board.getByLabel('Group by').selectOption('person')
  const task = row(board, 'Mia Lopez', 'Design onboarding')
  const title = task.getByRole('button', { name: 'Design onboarding empty states', exact: true })
  await pickUp(board, task)
  await expect(task).toHaveClass(/opacity-40/)
  await board.keyboard.press('Escape')
  await expect(task).not.toHaveClass(/opacity-40/)
  // A person can keep holding the button after pressing Escape. Release
  // after dnd-kit's short click suppression has expired.
  await board.waitForTimeout(150)
  await board.mouse.up()
  await expect(board.getByRole('dialog')).toHaveCount(0)
  await expect(task).toBeVisible()

  // The next intentional mouse or keyboard activation still opens the task.
  await title.click()
  await expect(board.getByRole('dialog')).toBeVisible()
  await board.keyboard.press('Escape')
  await expect(board.getByRole('dialog')).toHaveCount(0)
  await title.press('Enter')
  await expect(board.getByRole('dialog')).toBeVisible()
  await board.keyboard.press('Escape')
  await expect(board.getByRole('dialog')).toHaveCount(0)

  // Another drag is still possible, and moves the same row normally.
  await pickUp(board, task)
  await dropOn(board, group(board, 'Leo Park'))
  await expect(row(board, 'Leo Park', 'Design onboarding')).toBeVisible()
  await expect(task).toHaveCount(0)
})
