import { expect, test } from './helpers'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`week estimates reflect unfinished and matching work (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.clock.setFixedTime(new Date(2026, 5, 10, 12))
    await board.evaluate(() => localStorage.clear())
    await board.reload()
    await board.getByRole('button', { name: 'Calendar view' }).click()
    await board.getByRole('button', { name: 'Today', exact: true }).click()
    await board.getByRole('button', { name: 'Week', exact: true }).press('Enter')
    const day = board.locator('[data-day="2026-06-09"]')
    const workload = (name: string) => day.getByRole('img', { name, exact: true })
    await expect(workload('1h 30m estimated for 1 of 1 open task')).toHaveText('1.5h est.')
    const add = async (title: string, estimate?: string) => {
      await day.getByRole('button', { name: 'New task due June 9' }).click()
      const dialog = board.getByRole('dialog', { name: 'Create task' })
      await dialog.getByLabel('Task title').fill(title)
      if (estimate) {
        await dialog.getByRole('button', { name: 'Time needed: Not set' }).click()
        await dialog.getByRole('button', { name: estimate, exact: true }).click()
      }
      await dialog.getByRole('button', { name: /^Create task/ }).click()
      await expect(dialog).toHaveCount(0)
    }
    await add('Review notes', '30m')
    await expect(workload('2h estimated for 2 of 2 open tasks')).toHaveText('2h est.')
    await add('Unestimated planning')
    await expect(workload('2h estimated for 2 of 3 open tasks; more time not estimated')).toHaveText('2h+ est.')

    const search = board.getByLabel('Search tasks').filter({ visible: true })
    await search.fill('Fix drag flicker')
    await expect(workload('1h 30m estimated for 1 of 1 open task')).toHaveText('1.5h est.')
    await search.fill('')
    await expect(workload('2h estimated for 2 of 3 open tasks; more time not estimated')).toBeVisible()
    await day.getByRole('button', { name: /^Review notes/ }).press('Enter')
    const details = board.getByRole('dialog', { name: 'Task: Review notes' })
    await details.getByRole('button', { name: 'To Do', exact: true }).click()
    await details.getByRole('button', { name: 'Done', exact: true }).click()
    await details.getByRole('button', { name: 'Close', exact: true }).click()
    await expect(workload('1h 30m estimated for 1 of 2 open tasks; more time not estimated')).toHaveText('1.5h+ est.')
    await expect(day.getByRole('button', { name: /^Review notes/ })).toBeVisible()

    await board.getByRole('button', { name: 'Month', exact: true }).click()
    await expect(day.getByRole('img', { name: /estimated for/ })).toHaveCount(0)
  })
}
