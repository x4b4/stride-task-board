import type { Locator, Page } from '@playwright/test'
import { card, column, expect } from './helpers'

const activate = (target: Locator, phone: boolean) => phone ? target.tap() : target.press('Enter')
const saved = (board: Page, title: string) => board.evaluate(title => {
  const { tasks } = JSON.parse(localStorage.getItem('stride-demo')!)
  return tasks.find((task: { title: string }) => task.title === title)?.due_date
}, title)

export async function isoQuickAdd(board: Page, phone: boolean) {
  if (phone) await board.setViewportSize({ width: 320, height: 720 })
  const todo = column(board, 'To Do')
  await activate(todo.getByText('Quick add', { exact: true }), phone)
  const input = todo.getByLabel('New task title')
  await input.fill('File report 2024-02-29')
  await expect(todo.getByRole('list', { name: 'Added to the task' })).toContainText('Due Feb 29, 2024')
  await input.press('Enter')
  await expect(card(board, 'File report')).toBeVisible()
  await expect.poll(() => saved(board, 'File report')).toBe('2024-02-29')

  await input.fill('Keep date 2027-01-05')
  await activate(todo.getByTitle('Keep “2027-01-05” in the title instead'), phone)
  await expect(todo.getByRole('list', { name: 'Added to the task' })).toHaveCount(0)
  await input.press('Enter')
  await expect(card(board, 'Keep date 2027-01-05')).toBeVisible()
  await expect.poll(() => saved(board, 'Keep date 2027-01-05')).toBeNull()

  await input.fill('Review 2027-02-29')
  await expect(todo.getByRole('list', { name: 'Added to the task' })).toHaveCount(0)
  await input.press('Enter')
  await expect(card(board, 'Review 2027-02-29')).toBeVisible()
  await expect.poll(() => saved(board, 'Review 2027-02-29')).toBeNull()
  await input.press('Escape')

  if (phone) await board.getByRole('button', { name: 'Open menu' }).tap()
  await activate(board.getByRole('button', { name: 'Board options' }), phone)
  await activate(board.getByRole('button', { name: 'Add a list of tasks' }), phone)
  const list = board.getByRole('dialog', { name: 'Add a list of tasks' })
  await list.getByLabel('Your list').fill('- Submit invoice due 2025-01-07\n- [x] Review account 2028-02-29\n- Release 2027-01-05 – 2027-01-08')
  await expect(list.getByText('Due Jan 7, 2025')).toBeVisible()
  await expect(list.getByRole('button', { name: 'Add 3 tasks' })).toBeEnabled()
  await activate(list.getByRole('button', { name: 'Add 3 tasks' }), phone)
  await expect(card(board, 'Submit invoice')).toBeVisible()
  await expect.poll(() => saved(board, 'Submit invoice')).toBe('2025-01-07')
  await expect.poll(() => saved(board, 'Review account')).toBe('2028-02-29')
  await expect.poll(() => saved(board, 'Release 2027-01-05 – 2027-01-08')).toBeNull()
  await board.reload()
  await expect(card(board, 'File report')).toBeVisible()
  expect(await saved(board, 'File report')).toBe('2024-02-29')
  expect(await saved(board, 'Submit invoice')).toBe('2025-01-07')
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
}
