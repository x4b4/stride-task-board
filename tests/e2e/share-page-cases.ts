import type { Page } from '@playwright/test'
import { card, expect } from './helpers'
import { shareTo } from './share-to-stride'

export async function sharePage(board: Page) {
  const url = 'https://example.com/hikes?day=3#trail'
  const page = 'Best hiking trails'
  await shareTo(board, { text: page + '\r\n\r\n' + url })
  const form = board.getByRole('dialog', { name: 'Create task' })
  await expect(form.getByLabel('Task title')).toHaveValue(page)
  await expect(form.getByLabel('Description')).toHaveValue(url)
  await expect(board.getByRole('dialog')).toHaveCount(1)
  await expect(card(board, page)).toHaveCount(0)
  expect(new URL(board.url()).hash).toBe('')
  const submit = form.getByRole('button', { name: /Create task/ })
  if (board.viewportSize()!.width <= 320) await submit.tap()
  else await submit.press('Enter')
  await expect(card(board, page)).toHaveCount(1)
  await expect(board.getByRole('dialog')).toHaveCount(0)
  await board.reload()
  await expect(card(board, page)).toHaveCount(1)
  const row = card(board, page)
  if (board.viewportSize()!.width <= 320) await row.tap()
  else await row.press('Enter')
  const drawer = board.getByRole('dialog')
  await expect(drawer.getByRole('link', { name: /example\.com/ }).first()).toHaveAttribute('href', url)
  await drawer.getByRole('button', { name: 'Close', exact: true }).click()

  const long = 'Long shared note'
  await shareTo(board, { title: long, text: 'A description '.repeat(600), url })
  await expect(form.getByLabel('Task title')).toHaveValue(long)
  const description = await form.getByLabel('Description').inputValue()
  expect(description).toContain('A description')
  expect(description.length).toBeLessThanOrEqual(4950)
  expect(description.endsWith(url)).toBe(true)
  await form.getByLabel('Task title').press('Escape')
  await expect(form).toHaveCount(0)
  await expect(card(board, long)).toHaveCount(0)
}
