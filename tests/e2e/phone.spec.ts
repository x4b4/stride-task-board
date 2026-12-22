import { expect, test } from './helpers'

test('fits the screen, and the menu and tasks open', async ({ board }) => {
  const fits = () => board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
  expect(await fits()).toBe(true)
  await board.getByLabel('Open menu').tap()
  await expect(board.getByLabel('Edit Bug').filter({ visible: true })).toBeVisible()
  await board.getByLabel('Close menu').tap()
  await board.getByText('Design onboarding empty states').tap()
  await expect(board.getByRole('dialog')).toBeVisible()
  await board.getByLabel('Close', { exact: true }).tap()
  await board.getByRole('button', { name: 'List view' }).tap()
  await expect(board.getByLabel('Sort by')).toBeVisible()
  expect(await fits()).toBe(true)
})
