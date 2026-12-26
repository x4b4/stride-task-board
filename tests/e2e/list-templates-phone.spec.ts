import { expect, test } from './helpers'

test('a template is saved and used by touch, and a long name stays on screen', async ({ board }) => {
  const open = async () => {
    await board.getByRole('button', { name: /sidebar|menu/i }).first().tap()
    await board.getByRole('button', { name: 'Board options' }).tap()
    await board.getByRole('button', { name: 'Add a list of tasks' }).tap()
    return board.getByRole('dialog', { name: 'Add a list of tasks' })
  }
  let dialog = await open()
  await dialog.getByLabel('Your list').fill('Pack\n  Chargers')
  await dialog.getByRole('button', { name: 'Save as template' }).tap()
  await dialog.getByLabel('Template name').fill('W'.repeat(30))
  await dialog.getByRole('button', { name: 'Save', exact: true }).tap()
  await dialog.getByRole('button', { name: 'Cancel' }).tap()
  dialog = await open()
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  const remove = await dialog.getByRole('button', { name: /^Remove template/ }).boundingBox()
  expect(remove!.x + remove!.width).toBeLessThanOrEqual(await board.evaluate(() => innerWidth))
  await dialog.getByRole('button', { name: 'W'.repeat(30), exact: true }).tap()
  await expect(dialog.getByRole('button', { name: 'Add 1 task' })).toBeEnabled()
})
