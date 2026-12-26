import AxeBuilder from '@axe-core/playwright'
import { card, column, expect, test } from './helpers'

const axe = async (page: Parameters<typeof card>[0]) =>
  expect((await new AxeBuilder({ page }).include('[role=dialog]').analyze()).violations).toEqual([])

/** Run on desktop and phone. */
export function alreadyOnBoardCases() {
  test('a pasted list shows what is on the board already, and can leave it out', async ({ board }) => {
    await board.evaluate(() => {
      const data = new DataTransfer()
      data.setData('text/plain', 'weekly digest email!\nBuy balloons\nBuy candles')
      document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true }))
    })
    const dialog = board.getByRole('dialog', { name: 'Add a list of tasks' })
    const rows = dialog.getByRole('list', { name: 'Tasks to add' }).getByRole('listitem')
    await expect(rows).toHaveCount(3)
    await expect(rows.first()).toContainText('Already on your board:')
    await expect(rows.nth(1)).not.toContainText('Already')
    await axe(board)

    await dialog.getByRole('button', { name: 'Leave out 1 already on your board' }).click()
    await expect(rows).toHaveCount(2)
    await dialog.getByRole('button', { name: 'Put back 1 already on your board' }).click()
    await expect(rows).toHaveCount(3)
    await dialog.getByRole('button', { name: 'Leave out 1 already on your board' }).click()
    await dialog.getByRole('button', { name: 'Add 2 tasks' }).click()
    await expect(card(board, 'Buy balloons')).toBeVisible()
    await expect(board.getByText(/weekly digest email/i)).toHaveCount(1)
  })

  test('quick add and the full form say so too, and still let you add it', async ({ board }) => {
    const todo = column(board, 'To Do')
    await todo.getByText('Quick add').click()
    const box = todo.getByLabel('New task title')
    await box.fill('Weekly digest')
    await expect(todo.getByText(/Already on your board/)).toHaveCount(0)
    await box.fill('weekly digest email friday')
    await expect(todo.getByText(/Already on your board:/)).toBeVisible()
    await box.press('Enter')
    await expect(todo.getByText(/Already on your board/)).toHaveCount(0)
    await expect(card(board, 'weekly digest email')).toHaveCount(2)
    await box.press('Escape')

    await board.keyboard.press('c')
    const dialog = board.getByRole('dialog', { name: 'Create task' })
    await dialog.getByLabel('Task title').fill('Weekly digest email')
    await expect(dialog.getByRole('status')).toContainText('Already on your board: To Do')
    await axe(board)
    await expect(dialog.getByRole('button', { name: 'Create task' })).toBeEnabled()
    await dialog.getByLabel('Task title').fill('Weekly digest email 2')
    await expect(dialog.getByRole('status')).toBeEmpty()
  })
}
