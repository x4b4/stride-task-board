import { type Locator, type Page } from '@playwright/test'
import { expect, card } from './helpers'

const act = (board: Page, button: Locator) => board.viewportSize()!.width <= 320 ? button.tap() : button.click()

async function openNewHash(page: Page, fields: Record<string, string> = {}) {
  await page.evaluate((parts) => {
    location.hash = Object.keys(parts).length ? '#new?' + new URLSearchParams(parts).toString() : '#new'
  }, fields)
  await expect.poll(() => new URL(page.url()).hash).toBe('')
}

export async function isolatedDrafts(board: Page) {
  const modal = board.getByRole('dialog', { name: 'Create task' })
  const launch = board.getByRole('button', { name: 'New task', exact: true })
  await act(board, launch)
  await modal.getByLabel('Task title').fill('My private draft')
  await modal.getByLabel('Description').fill('Keep this draft')
  await act(board, modal.getByRole('radio', { name: 'High' }))
  await modal.getByLabel('Due date', { exact: true }).fill('2027-01-03')
  await act(board, modal.getByRole('button', { name: 'Repeat: Never' }))
  await act(board, modal.getByRole('button', { name: 'Every week', exact: true }))
  await modal.getByLabel('Task title').press('Escape')
  await expect(modal).toHaveCount(0)

  await openNewHash(board)
  await expect(modal.getByLabel('Task title')).toHaveValue('')
  await expect(modal.getByLabel('Description')).toHaveValue('')
  await expect(modal.getByRole('radio', { name: 'Normal' })).toBeChecked()
  await expect(modal.getByLabel('Due date', { exact: true })).toHaveValue('')
  await expect(modal.getByRole('button', { name: 'Repeat: Never' })).toBeVisible()
  await act(board, modal.getByRole('button', { name: 'Cancel' }))

  await openNewHash(board, { title: 'Shared appointment', text: 'Only this text' })
  await expect(modal.getByLabel('Task title')).toHaveValue('Shared appointment')
  await expect(modal.getByLabel('Description')).toHaveValue('Only this text')
  await expect(modal.getByRole('radio', { name: 'Normal' })).toBeChecked()
  await expect(modal.getByLabel('Due date', { exact: true })).toHaveValue('')
  await expect(modal.getByRole('button', { name: 'Repeat: Never' })).toBeVisible()
  await expect(card(board, 'Shared appointment')).toHaveCount(0)
  await act(board, modal.getByRole('button', { name: /Create task/ }))
  await expect(card(board, 'Shared appointment')).toBeVisible()

  await act(board, launch)
  await expect(modal.getByLabel('Task title')).toHaveValue('My private draft')
  await expect(modal.getByLabel('Description')).toHaveValue('Keep this draft')
  await expect(modal.getByRole('radio', { name: 'High' })).toBeChecked()
  await expect(modal.getByLabel('Due date', { exact: true })).toHaveValue('2027-01-03')
  await expect(modal.getByRole('button', { name: 'Repeat: Every week' })).toBeVisible()
  await act(board, modal.getByRole('button', { name: 'Cancel' }))
  await expect(card(board, 'My private draft')).toHaveCount(0)
}

export async function queuedShares(board: Page) {
  const modal = board.getByRole('dialog', { name: 'Create task' })
  await openNewHash(board, { title: 'Same title', text: 'First note' })
  await expect(modal.getByLabel('Description')).toHaveValue('First note')
  await modal.getByLabel('Description').fill('Edited first note')

  await openNewHash(board, { title: 'Same title', text: 'Second note' })
  await openNewHash(board, { text: 'One item\nAnother item' })
  await expect(board.getByRole('dialog')).toHaveCount(1)
  await expect(modal.getByLabel('Description')).toHaveValue('Edited first note')
  await act(board, modal.getByRole('button', { name: 'Cancel' }))
  await expect(modal.getByLabel('Description')).toHaveValue('Second note')
  await expect(board.getByRole('dialog')).toHaveCount(1)
  await modal.getByLabel('Task title').press('Escape')
  const list = board.getByRole('dialog', { name: 'Add a list of tasks' })
  await expect(list.getByRole('textbox').first()).toHaveValue('One item\nAnother item')
  await expect(board.getByRole('dialog')).toHaveCount(1)
  await act(board, list.getByRole('button', { name: 'Cancel' }))
  await expect(board.getByRole('dialog')).toHaveCount(0)
  await expect(card(board, 'Same title')).toHaveCount(0)
  await expect(card(board, 'One item')).toHaveCount(0)
}

export async function isolatedListDraft(board: Page) {
  const openList = async () => {
    const menu = board.getByRole('button', { name: 'Open menu' })
    if (await menu.isVisible()) await act(board, menu)
    await act(board, board.getByRole('button', { name: 'Board options' }))
    await act(board, board.getByRole('button', { name: 'Add a list of tasks' }))
  }
  const list = board.getByRole('dialog', { name: 'Add a list of tasks' })
  const input = list.getByLabel('Your list')
  await openList()
  await input.fill('Separate local draft')
  await input.press('Escape')
  await expect(list).toHaveCount(0)
  await openNewHash(board, { text: 'Shared item A\nShared item B' })
  await expect(input).toHaveValue('Shared item A\nShared item B')
  await act(board, list.getByRole('button', { name: 'Add 2 tasks' }))
  await expect(card(board, 'Shared item A')).toBeVisible()
  await openList()
  await expect(input).toHaveValue('Separate local draft')
  await act(board, list.getByRole('button', { name: 'Cancel' }))
  await expect(card(board, 'Separate local draft')).toHaveCount(0)
}
