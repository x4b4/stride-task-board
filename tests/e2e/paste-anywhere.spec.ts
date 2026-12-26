import type { Page } from '@playwright/test'
import { card, expect, test } from './helpers'

const copy = async (page: Page, text: string) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.evaluate((t) => navigator.clipboard.writeText(t), text)
}
const list = (page: Page) => page.getByRole('dialog', { name: 'Add a list of tasks' })
/** Carries text or a file over the page, as if from another app. */
const carry = (page: Page, events: string[], from: { text?: string; file?: string }) =>
  page.evaluate(({ events, from }) => {
    const data = new DataTransfer()
    if (from.text) data.setData('text/plain', from.text)
    if (from.file) data.items.add(new File(['Title,Status\nFrom a file,In Progress'], from.file))
    return events.map((type) => document.querySelector('main')!.dispatchEvent(new DragEvent(type, { dataTransfer: data, bubbles: true, cancelable: true })))
  }, { events, from })

for (const view of ['Board', 'List', 'Calendar']) {
  test(`a copied list can be pasted straight onto the ${view.toLowerCase()}`, async ({ board }) => {
    for (let i = 0; i < ['Board', 'List', 'Calendar'].indexOf(view); i++) await board.keyboard.press('v')
    await copy(board, '- Book the venue\n- Order cake !high')
    await board.keyboard.press('ControlOrMeta+v')
    await expect(list(board).getByRole('list', { name: 'Tasks to add' }).locator(':scope > li')).toHaveCount(2)
    await board.keyboard.press('ControlOrMeta+Enter')
    await expect(list(board)).toBeHidden()
    if (view === 'Board') await expect(card(board, 'Order cake')).toBeVisible()
  })
}

test('pasting into search or an open task stays there', async ({ board }) => {
  await copy(board, 'digest')
  await board.keyboard.press('/')
  await board.keyboard.press('ControlOrMeta+v')
  await expect(board.getByRole('searchbox').or(board.getByLabel(/Search/)).first()).toHaveValue('digest')
  await expect(list(board)).toBeHidden()
  await card(board, 'Weekly digest email').press('Enter')
  await expect(board.getByRole('dialog')).toBeVisible()
  await board.keyboard.press('ControlOrMeta+v')
  await expect(list(board)).toBeHidden()
})

test('a pasted Stride link offers its tasks', async ({ board }) => {
  await board.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await card(board, 'Weekly digest email').press('x')
  await board.getByRole('button', { name: 'Share' }).click()
  await expect(board.getByText('Anyone who opens it')).toBeVisible()
  await board.keyboard.press('Escape')
  await board.keyboard.press('ControlOrMeta+v')
  await expect(board.getByRole('dialog', { name: 'Shared with you' })).toContainText('Weekly digest email')
})

test('a file or text can be dropped on the board', async ({ board }) => {
  await carry(board, ['dragover'], { file: 'tasks.csv' })
  await expect(board.getByText('Drop to add tasks')).toBeVisible()
  await carry(board, ['dragleave'], {})
  await expect(board.getByText('Drop to add tasks')).toBeHidden()
  await carry(board, ['dragover', 'drop'], { file: 'photo.png' })
  await expect(board.getByText('Use a Trello, CSV or text file.')).toBeVisible()
  await expect(board.getByText('Drop to add tasks')).toBeHidden()
  await carry(board, ['dragover', 'drop'], { file: 'tasks.csv' })
  await list(board).getByRole('button', { name: 'Add 1 task' }).click()
  await expect(card(board, 'From a file')).toBeVisible()
  // With a window open a file is refused, but never opened in place of Stride.
  await board.keyboard.press('c')
  await expect(board.getByRole('dialog')).toBeVisible()
  expect(await carry(board, ['dragover', 'drop'], { file: 'tasks.csv' })).toEqual([false, false])
  await expect(list(board)).toBeHidden()
  await board.keyboard.press('Escape')
  await carry(board, ['dragover', 'drop'], { text: 'Call Sam\nCall Mia' })
  await expect(list(board).getByRole('button', { name: 'Add 2 tasks' })).toBeVisible()
})
