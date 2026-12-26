import type { Page } from '@playwright/test'
import { card, expect, test } from './helpers'

const open = async (page: Page) => {
  await page.keyboard.press('ControlOrMeta+k')
  await page.keyboard.type('add a list')
  await page.keyboard.press('Enter')
  return page.getByRole('dialog', { name: 'Add a list of tasks' })
}
const put = (page: Page, text: string) => page.evaluate((text) => localStorage.setItem('stride-list-templates', JSON.stringify([{name:'Weekend',text}])), text)
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('stride-list-templates') ?? '[]'))

for (const colorScheme of ['light', 'dark'] as const) {
  test(`a newly saved template is not overwritten by an old form (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    const dialog = await open(board)
    await dialog.getByLabel('Your list').fill('Old draft')
    await dialog.getByRole('button', { name: 'Save as template' }).press('Enter')
    const name = dialog.getByLabel('Template name')
    await name.fill('Weekend')
    // The second tab saved this name after the first tab opened its form.
    await put(board, 'Newer saved list')
    await dialog.getByRole('button', { name: 'Save', exact: true }).press('Enter')
    await expect(dialog.getByRole('button', { name: 'Replace' })).toBeVisible()
    expect(await stored(board)).toEqual([{name:'Weekend',text:'Newer saved list'}])
    await expect(name).toBeVisible()
    await expect(card(board, 'Old draft')).toHaveCount(0)
    // The user now explicitly chooses Replace after the form refreshes.
    await dialog.getByRole('button', { name: 'Replace' }).press('Enter')
    await expect(dialog.getByText('Template: Weekend')).toBeVisible()
    expect(await stored(board)).toEqual([{name:'Weekend',text:'Old draft'}])
  })

  test(`removing and undoing a stale template never loses a newer list (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await put(board, 'Original list')
    const dialog = await open(board)
    await put(board, 'Changed in another tab')
    await dialog.getByRole('button', { name: 'Remove template: Weekend' }).press('Enter')
    await expect(dialog.getByRole('button', { name: 'Weekend', exact: true })).toBeVisible()
    expect(await stored(board)).toEqual([{name:'Weekend',text:'Changed in another tab'}])
    await expect(board.getByRole('button', { name: 'Undo' })).toHaveCount(0)
    await dialog.getByRole('button', { name: 'Weekend', exact: true }).press('Enter')
    await expect(dialog.getByLabel('Your list')).toHaveValue('Changed in another tab')
    await dialog.getByLabel('Your list').fill('')
    await dialog.getByRole('button', { name: 'Remove template: Weekend' }).press('Enter')
    await expect(dialog.getByRole('button', { name: 'Weekend', exact: true })).toHaveCount(0)
    await put(board, 'Saved after deletion')
    await board.getByRole('button', { name: 'Undo' }).press('Enter')
    expect(await stored(board)).toEqual([{name:'Weekend',text:'Saved after deletion'}])
    await dialog.getByRole('button', { name: 'Weekend', exact: true }).press('Enter')
    await expect(dialog.getByLabel('Your list')).toHaveValue('Saved after deletion')
  })
}
