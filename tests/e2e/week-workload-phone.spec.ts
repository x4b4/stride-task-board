import { expect, test } from './helpers'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`week estimates fit a narrow phone and update after estimation (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.setViewportSize({ width: 320, height: 720 })
    await board.clock.setFixedTime(new Date(2026, 5, 10, 12))
    await board.evaluate(() => localStorage.clear())
    await board.reload()
    await board.getByRole('button', { name: 'Calendar view' }).tap()
    await board.getByRole('button', { name: 'Today', exact: true }).tap()
    await board.getByRole('button', { name: 'Week', exact: true }).tap()
    const day = board.getByRole('region', { name: 'Tuesday, June 9' })
    await expect(day.getByRole('img', { name: '1h 30m estimated for 1 of 1 open task' })).toHaveText('1.5h est.')
    await day.getByRole('button', { name: 'New task due June 9' }).tap()
    const dialog = board.getByRole('dialog', { name: 'Create task' })
    await dialog.getByLabel('Task title').fill('Unestimated planning')
    await dialog.getByRole('button', { name: /^Create task/ }).tap()
    await expect(day.getByRole('img', { name: '1h 30m estimated for 1 of 2 open tasks; more time not estimated' })).toHaveText('1.5h+ est.')
    await day.getByRole('button', { name: /^Unestimated planning/ }).tap()
    const details = board.getByRole('dialog', { name: 'Task: Unestimated planning' })
    await details.getByRole('button', { name: 'Time needed: Not set' }).tap()
    await details.getByRole('button', { name: '30m', exact: true }).tap()
    await details.getByRole('button', { name: 'Close', exact: true }).tap()
    const workload = day.getByRole('img', { name: '2h estimated for 2 of 2 open tasks' })
    await expect(workload).toHaveText('2h est.')
    const box = (await workload.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(320)
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await board.getByRole('button', { name: 'Month', exact: true }).tap()
    await expect(day.getByRole('img', { name: /estimated for/ })).toHaveCount(0)
  })
}
