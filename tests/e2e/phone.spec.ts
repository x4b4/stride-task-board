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

test('status filter is usable on a phone', async ({ board }) => {
  await board.getByRole('button', { name: /^Filter/ }).tap()
  await board.getByRole('checkbox', { name: 'In Review', exact: true }).check()
  await board.getByRole('button', { name: /^Filter/ }).tap()
  await expect(board.getByText('Weekly digest email', { exact: true })).toBeVisible()
  await expect(board.getByText('Design onboarding empty states', { exact: true })).toHaveCount(0)
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await board.getByRole('button', { name: 'Remove filter: In Review' }).tap()
  await expect(board.getByText('Design onboarding empty states', { exact: true })).toBeVisible()
})
