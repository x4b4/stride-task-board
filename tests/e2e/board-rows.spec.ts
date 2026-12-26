import type { Page } from '@playwright/test'
import { card, expect, test, undo } from './helpers'

const box = (page: Page, row: string, column: string) => page.getByRole('group', { name: `${row}, ${column}`, exact: true })

async function drag(page: Page, title: string, row: string, column: string) {
  const from = (await card(page, title).boundingBox())!
  const to = (await box(page, row, column).boundingBox())!
  await page.mouse.move(from.x + 90, from.y + 14)
  await page.mouse.down()
  await page.mouse.move(to.x + to.width / 2, to.y + 20, { steps: 10 })
  await page.mouse.up()
}

test('split the board into rows and drag across both ways', async ({ board }) => {
  await board.getByRole('button', { name: 'Board options' }).click()
  await board.getByRole('button', { name: 'Board in rows' }).click()
  const title = 'Weekly digest email'
  await expect(box(board, 'Ava Chen', 'In Review')).toContainText(title)

  // To another person and column at once, with one undo.
  await drag(board, title, 'Mia Lopez', 'In Progress')
  await expect(box(board, 'Mia Lopez', 'In Progress')).toContainText(title)
  await expect(box(board, 'Ava Chen', 'In Review')).not.toContainText(title)
  await expect(board.getByRole('dialog')).toHaveCount(0) // dragging doesn't open the task
  await undo(board)
  await expect(box(board, 'Ava Chen', 'In Review')).toContainText(title)

  // The sidebar still takes cards.
  const from = (await card(board, title).boundingBox())!
  const bug = (await board.locator('[data-drop^="label:"]').filter({ hasText: 'Bug', visible: true }).boundingBox())!
  await board.mouse.move(from.x + 90, from.y + 14)
  await board.mouse.down()
  await board.mouse.move(bug.x + 60, bug.y + 12, { steps: 10 })
  await board.mouse.up()
  await expect(card(board, title)).toContainText('Bug')

  // The choice and the order of rows outlive a reload.
  await board.getByLabel('Rows').selectOption('priority')
  await expect(board.getByRole('region', { name: 'High', exact: true })).toBeVisible()
  await board.reload()
  await expect(box(board, 'High', 'In Progress')).toContainText('Fix drag flicker')
  await board.getByLabel('Rows').selectOption('none')
  await expect(board.getByLabel('To Do column')).toBeVisible()
})

test('rows fold, follow a search and work from the keyboard', async ({ board }) => {
  await board.keyboard.press('Control+k')
  await board.keyboard.type('board in rows')
  await board.keyboard.press('Enter')
  const ava = board.getByRole('region', { name: 'Ava Chen', exact: true })
  await ava.getByRole('button', { name: /^Ava Chen/ }).click()
  await expect(box(board, 'Ava Chen', 'In Review')).toHaveCount(0)

  // A search opens every row and leaves out the ones without a match.
  await board.getByLabel('Search tasks').filter({ visible: true }).fill('digest')
  await expect(box(board, 'Ava Chen', 'In Review')).toContainText('Weekly digest')
  await expect(board.getByRole('region', { name: 'Leo Park', exact: true })).toHaveCount(0)

  const digest = card(board, 'Weekly digest email')
  await digest.focus()
  await board.keyboard.press('r')
  await board.keyboard.type('Digest')
  await board.keyboard.press('Enter')
  await expect(card(board, 'Digest')).toBeFocused()
  await board.keyboard.press('x')
  await expect(board.getByText('1 selected')).toBeVisible()
})
