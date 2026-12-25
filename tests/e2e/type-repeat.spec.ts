import { card, column, expect, test } from './helpers'

test('quick add reads how often a task repeats, and finishing it adds the next one', async ({ board }) => {
  const todo = column(board, 'To Do')
  await todo.getByRole('button', { name: 'Quick add' }).click()
  const title = board.getByLabel('New task title')
  const picked = board.getByRole('list', { name: 'Added to the task' })
  await title.fill('Water plants every friday')
  await expect(picked).toContainText(/Every week, from \w/)

  // Clicking it puts the words back.
  await picked.getByRole('button').click()
  await expect(picked).toHaveCount(0)
  await expect(title).toBeFocused()
  await title.fill('')
  await title.fill('Pay rent every month')
  await expect(picked).toContainText('Every month')
  await title.press('Enter')
  await board.keyboard.press('Escape')

  await expect(card(board, 'Pay rent').getByTitle('Repeats every month')).toBeVisible()
  await board.getByRole('button', { name: 'Mark “Pay rent” as done' }).click()
  await expect(todo.getByRole('group', { name: 'Pay rent. Press Enter' })).toBeVisible()
  await expect(column(board, 'Done').getByRole('group', { name: 'Pay rent. Press Enter' })).toBeVisible()
})

test('a repeat stays in the title of a task added to Done', async ({ board }) => {
  await column(board, 'Done').getByRole('button', { name: 'Quick add' }).click()
  await board.getByLabel('New task title').fill('Water plants every friday')
  await expect(board.getByRole('list', { name: 'Added to the task' })).toHaveCount(0)
  await board.getByLabel('New task title').press('Enter')
  await expect(card(board, 'Water plants every friday')).toBeVisible()
})
