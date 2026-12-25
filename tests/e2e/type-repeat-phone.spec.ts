import { column, expect, test } from './helpers'

test('a typed repeat and the hint fit on a phone', async ({ board }) => {
  await column(board, 'To Do').getByRole('button', { name: 'Quick add' }).tap()
  await expect(board.getByText('every week')).toBeVisible()
  await board.getByLabel('New task title').fill('Call the plant shop #bug @mia !high ~45m every other wednesday')
  await expect(board.getByRole('list', { name: 'Added to the task' })).toContainText('Every 2 weeks, from')
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.body.scrollWidth <= innerWidth)).toBe(true)
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`a Done list keeps the typed repeat words on a narrow phone (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.setViewportSize({ width: 320, height: 650 })
    await board.getByRole('button', { name: 'Open menu' }).tap()
    await board.getByRole('button', { name: 'Board options' }).tap()
    await board.getByRole('button', { name: 'Add a list of tasks' }).tap()
    const dialog = board.getByRole('dialog', { name: 'Add a list of tasks' })
    await dialog.getByLabel('Your list').fill('Water plants every friday\nPay rent every month')
    const rows = dialog.getByRole('list', { name: 'Tasks to add' }).locator(':scope > li')
    await expect(rows.first()).toContainText('Every week')
    await dialog.getByRole('button', { name: 'To Do', exact: true }).tap()
    await dialog.getByRole('button', { name: 'Done', exact: true }).tap()
    await expect(rows.first().getByText('Water plants every friday', { exact: true })).toBeVisible()
    await expect(rows.nth(1).getByText('Pay rent every month', { exact: true })).toBeVisible()
    expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
    await dialog.getByRole('button', { name: 'Add 2 tasks' }).tap()
    await expect(dialog).toHaveCount(0)
    await expect(board.getByText('2 tasks added')).toBeVisible()
    const saved = await board.evaluate(() => JSON.parse(localStorage.getItem('stride-demo')!).tasks.filter((t: { title: string }) => ['Water plants every friday', 'Pay rent every month'].includes(t.title)))
    expect(saved).toHaveLength(2)
    expect(saved.every((t: { status: string; due_date: string | null; description: string | null }) => t.status === 'done' && t.due_date === null && t.description === null)).toBe(true)
  })
}

test('a repeat chip on a phone puts its entire alternating-weekday phrase back', async ({ board }) => {
  await board.setViewportSize({ width: 320, height: 650 })
  await column(board, 'To Do').getByRole('button', { name: 'Quick add' }).tap()
  const title = board.getByLabel('New task title')
  await title.fill('Order filters every other wednesday')
  const picked = board.getByRole('list', { name: 'Added to the task' })
  await expect(picked).toContainText('Every 2 weeks, from')
  await picked.getByRole('button').tap()
  await expect(picked).toHaveCount(0)
  await title.press('Enter')
  await expect(board.getByText('Order filters every other wednesday', { exact: true })).toBeVisible()
})
