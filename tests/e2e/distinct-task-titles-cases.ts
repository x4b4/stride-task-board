import AxeBuilder from '@axe-core/playwright'
import type { Locator, Page } from '@playwright/test'
import { card, expect } from './helpers'

const act = (board: Page, button: Locator) => board.viewportSize()!.width <= 320 ? button.tap() : button.press('Enter')
const paste = (board: Page, text: string) => board.evaluate((value) => {
  const data = new DataTransfer()
  data.setData('text/plain', value)
  document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true }))
}, text)

export async function distinctTitles(board: Page) {
  await board.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    const rename = (old: string, title: string) => {
      state.tasks.find((t: { title: string }) => t.title === old).title = title
    }
    rename('Fix drag flicker in Safari', 'Run C# tests')
    rename('Design onboarding empty states', 'काम')
    rename('Interview five people about weekly planning', 'Review 5')
    localStorage.setItem('stride-demo', JSON.stringify(state))
  })
  await board.reload()
  // Wait for the new board and its paste listener to mount after the fixture reload.
  await expect(card(board, 'Run C# tests')).toHaveCount(1)
  await paste(board, 'weekly digest email!\nRun C++ tests\nकम\nReview 5%')
  const dialog = board.getByRole('dialog', { name: 'Add a list of tasks' })
  const rows = dialog.getByRole('list', { name: 'Tasks to add' }).getByRole('listitem')
  await expect(rows).toHaveCount(4)
  await expect(rows.first()).toContainText('Already on your board:')
  for (const title of ['Run C++ tests', 'कम', 'Review 5%']) {
    const row = rows.filter({ hasText: title })
    await expect(row).toHaveCount(1)
    await expect(row).not.toContainText('Already on your board')
  }
  await act(board, dialog.getByRole('button', { name: 'Leave out 1 already on your board' }))
  await expect(rows).toHaveCount(3)
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  expect((await new AxeBuilder({ page: board }).include('[role=dialog]').withTags(['wcag2a', 'wcag2aa']).analyze()).violations).toEqual([])
  await act(board, dialog.getByRole('button', { name: 'Add 3 tasks' }))
  await expect(dialog).toHaveCount(0)
  for (const title of ['Run C# tests', 'Run C++ tests', 'काम', 'कम', 'Review 5', 'Review 5%', 'Weekly digest email']) {
    await expect(card(board, title)).toHaveCount(1)
  }
}

export async function retryChosenRows(board: Page) {
  await paste(board, 'weekly digest email!\nFresh copy\nFresh copy')
  const dialog = board.getByRole('dialog', { name: 'Add a list of tasks' })
  const rows = dialog.getByRole('list', { name: 'Tasks to add' }).getByRole('listitem')
  await act(board, dialog.getByRole('button', { name: 'Leave out 1 already on your board' }))
  await expect(rows).toHaveCount(2)
  // As in the existing partial-list test, fail the demo's next write after the first copy succeeds.
  await board.evaluate(() => {
    const real = window.structuredClone
    window.structuredClone = (value, options) => {
      if (JSON.stringify(value).includes('"Fresh copy"')) throw new Error('Offline')
      return real(value, options)
    }
    Object.assign(window, { goOnline: () => (window.structuredClone = real) })
  })
  await act(board, dialog.getByRole('button', { name: 'Add 2 tasks' }))
  await expect(dialog.getByRole('alert')).toContainText('couldn’t be saved')
  await expect(dialog.getByLabel('Your list')).toHaveValue('Fresh copy')
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText('Already on your board:')
  const retry = dialog.getByRole('button', { name: 'Add 1 task' })
  await expect(retry).toBeEnabled()
  await expect(board.getByRole('button', { name: 'Undo' }).first()).toBeVisible()
  await board.evaluate(() => (window as unknown as { goOnline: () => void }).goOnline())
  await act(board, retry)
  await expect(dialog).toHaveCount(0)
  await expect(card(board, 'Fresh copy')).toHaveCount(2)
  await expect(card(board, 'Weekly digest email')).toHaveCount(1)
}
