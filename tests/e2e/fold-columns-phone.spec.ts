import { column, expect, test } from './helpers'

test('a column folds and opens with a tap', async ({ board }) => {
  await column(board, 'To Do').getByRole('button', { name: 'To Do', exact: true }).tap()
  await expect(column(board, 'In Progress')).toBeInViewport({ ratio: 0.9 })
  await column(board, 'To Do').getByRole('button', { name: 'To Do 3 tasks' }).tap()
  await expect(column(board, 'To Do').getByRole('group')).toHaveCount(3)
})
