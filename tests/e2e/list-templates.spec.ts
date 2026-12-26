import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { card, expect, test } from './helpers'

const open = async (page: Page) => {
  await page.keyboard.press('ControlOrMeta+k')
  await page.keyboard.type('add a list')
  await page.keyboard.press('Enter')
  return page.getByRole('dialog', { name: 'Add a list of tasks' })
}
const LIST = 'Water the plants tomorrow\nBack up photos !high\n  Phone\n  Camera'

test('a list is saved as a template, survives a reload, and can be replaced or removed', async ({ board }) => {
  let dialog = await open(board)
  const box = dialog.getByLabel('Your list')
  await expect(dialog.getByRole('button', { name: 'Save as template' })).toHaveCount(0)
  await box.fill(LIST)
  await dialog.getByRole('button', { name: 'Save as template' }).click()
  const name = dialog.getByLabel('Template name')
  await expect(name).toBeFocused()
  expect((await new AxeBuilder({ page: board }).include('[role=dialog]').analyze()).violations).toEqual([])
  await name.press('Escape')
  await expect(box).toBeFocused() // only the name box closes
  await dialog.getByRole('button', { name: 'Save as template' }).click()
  await name.fill('Sunday')
  await name.press('Enter')
  await expect(dialog.getByText('Template: Sunday')).toBeVisible()
  await expect(box).toBeFocused()
  await dialog.getByRole('button', { name: 'Cancel' }).click()

  await board.reload()
  await expect(card(board, 'Weekly digest email')).toBeVisible()
  dialog = await open(board)
  await dialog.getByRole('button', { name: 'Sunday', exact: true }).click()
  await expect(box).toHaveValue(LIST)

  await box.fill('Rest')
  await dialog.getByRole('button', { name: 'Save as template' }).click()
  await name.fill('sunday')
  await dialog.getByRole('button', { name: 'Replace' }).click()
  await box.fill('')
  expect((await new AxeBuilder({ page: board }).include('[role=dialog]').analyze()).violations).toEqual([])
  await dialog.getByRole('button', { name: 'Remove template: sunday' }).click()
  await expect(dialog.getByRole('button', { name: 'sunday', exact: true })).toHaveCount(0)
  await board.getByRole('button', { name: 'Undo' }).click()
  await dialog.getByRole('button', { name: 'sunday', exact: true }).click()
  await dialog.getByRole('button', { name: 'Add 1 task' }).click()
  await expect(card(board, 'Rest')).toBeVisible()
})

test('a template with a ready-made name takes its place, and a ninth has to wait', async ({ board }) => {
  await board.evaluate(() => localStorage.setItem('stride-list-templates', JSON.stringify(['Trip', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].map((name) => ({ name, text: `Do ${name}` })))))
  const dialog = await open(board)
  await dialog.getByRole('button', { name: 'Trip', exact: true }).click()
  await expect(dialog.getByLabel('Your list')).toHaveValue('Do Trip')
  await dialog.getByLabel('Your list').fill('Something else')
  await dialog.getByRole('button', { name: 'Save as template' }).click()
  await dialog.getByLabel('Template name').fill('Ninth')
  await expect(dialog.getByRole('alert')).toContainText('You have 8.')
  await expect(dialog.getByRole('button', { name: 'Save', exact: true })).toBeDisabled()
  await dialog.getByLabel('Template name').fill('b')
  await expect(dialog.getByRole('button', { name: 'Replace' })).toBeEnabled()
})
