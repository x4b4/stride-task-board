import { expect, test } from './helpers'

test('fits the screen, and the menu and tasks open', async ({ board }) => {
  const fits = () => board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
  expect(await fits()).toBe(true)
  await board.getByLabel('Open menu').tap()
  const logo = board.locator('aside:visible svg[viewBox="0 0 120 120"]')
  await expect(logo).toBeVisible()
  await expect(logo.locator('path').last()).toHaveAttribute('stroke', '#0794f6')
  await expect(board.getByLabel('Edit Bug').filter({ visible: true })).toBeVisible()
  await board.getByLabel('Close menu').tap()
  await board.getByText('Design onboarding empty states').tap()
  await expect(board.getByRole('dialog')).toBeVisible()
  await board.getByLabel('Close', { exact: true }).tap()
  await board.getByRole('button', { name: 'List view' }).tap()
  await expect(board.getByLabel('Sort by')).toBeVisible()
  expect(await fits()).toBe(true)
})

test('calendar lists the month’s busy days on a phone', async ({ board }) => {
  await board.clock.setFixedTime(new Date()) // the day can't change mid-test
  await board.getByRole('button', { name: 'Calendar view' }).tap()
  await expect(board.getByRole('table')).toBeHidden()
  await board.getByRole('button', { name: /^New task due/ }).first().tap()
  await board.getByLabel('Task title').fill('Buy film')
  await board.getByRole('button', { name: 'Create task' }).tap()
  await board.getByRole('button', { name: /^Buy film/ }).tap()
  await expect(board.getByRole('dialog')).toBeVisible()
  await board.getByLabel('Close', { exact: true }).tap()
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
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

test('several tasks can be changed on a phone', async ({ board }) => {
  await board.getByRole('button', { name: 'List view' }).tap()
  await board.getByRole('button', { name: 'Select', exact: true }).tap()
  await board.getByText('Weekly digest email').tap()
  await board.getByText('Let people reorder labels').tap()
  const fits = () => board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
  for (const name of ['Status', 'Priority', 'Due date', 'Add label', 'Assign']) {
    const button = board.getByRole('button', { name, exact: true })
    await button.tap()
    const panel = (await button.locator('xpath=following-sibling::div').boundingBox())!
    expect(panel.x, name).toBeGreaterThanOrEqual(0)
    expect(panel.x + panel.width, name).toBeLessThanOrEqual(await board.evaluate(() => innerWidth))
    expect(await fits()).toBe(true)
    await button.tap()
  }
  await board.getByRole('button', { name: 'Assign', exact: true }).tap()
  await board.getByRole('button', { name: 'Leo Park' }).last().tap()
  await expect(board.getByText('2 tasks assigned to Leo Park')).toBeVisible()
})
