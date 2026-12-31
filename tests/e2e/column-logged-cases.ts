import type { Locator, Page } from '@playwright/test'
import { card, column, expect } from './helpers'

export async function columnLogged(board: Page, mobile = false) {
  if (mobile) await board.setViewportSize({ width: 320, height: 720 })
  const act = (target: Locator) => mobile ? target.tap() : target.press('Enter')
  const todo = column(board, 'To Do')
  const titles = ['Design onboarding empty states', 'Interview five people about weekly planning', 'Let people reorder labels']
  const order = async () => (await todo.locator('[data-task]').allInnerTexts()).map(text => titles.find(title => text.includes(title)))
  await expect.poll(order).toEqual(titles)
  for (const [title, minutes] of [[titles[1], '25m'], [titles[2], '1h']]) {
    await act(card(board, title))
    const drawer = board.getByRole('dialog', { name: `Task: ${title}` })
    await act(drawer.getByRole('button', { name: 'Log time', exact: true }))
    await board.getByLabel('Type a time').fill(minutes)
    await board.keyboard.press('Enter')
    await expect(drawer.getByRole('button', { name: `${minutes} spent` })).toBeVisible()
    await act(drawer.getByRole('button', { name: 'Close', exact: true }))
  }
  const search = board.getByLabel('Search tasks').filter({ visible: true })
  await search.fill('Interview')
  await expect(todo.locator('[data-task]')).toHaveCount(1)
  const sort = async () => {
    await act(todo.getByRole('button', { name: /Set a limit or sort/ }))
    await act(todo.getByRole('button', { name: 'Sort by logged time', exact: true }))
  }
  await sort()
  await expect(board.getByText('Sorted by logged time', { exact: true })).toBeVisible()
  await search.fill('')
  const sorted = [titles[2], titles[1], titles[0]]
  await expect.poll(order).toEqual(sorted)
  if (mobile) await board.getByRole('button', { name: 'Undo', exact: true }).first().tap()
  else {
    await todo.getByRole('button', { name: /Set a limit or sort/ }).focus()
    await board.keyboard.press('ControlOrMeta+z')
  }
  await expect.poll(order).toEqual(titles)
  await sort()
  await expect.poll(order).toEqual(sorted)
  await board.reload()
  await expect.poll(order).toEqual(sorted)
  await sort()
  await expect(board.getByText('Already sorted by logged time.')).toBeVisible()
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
}
