import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './helpers'

for (const colorScheme of ['light', 'dark'] as const) {
  // Finishes four sample tasks one to four weeks ago, the way the board records it.
  test(`finished by week says how long the open tasks would take (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.evaluate(() => {
      const store = JSON.parse(localStorage.getItem('stride-demo')!)
      store.tasks.slice(-4).forEach((task: { id: string; status: string }, i: number) => {
        task.status = 'done'
        store.activity.push({ id: `moved-${i}`, task_id: task.id, kind: 'status_changed', meta: { from: 'todo', to: 'done' }, created_at: new Date(Date.now() - (i + 1) * 7 * 864e5).toISOString() })
      })
      localStorage.setItem('stride-demo', JSON.stringify(store))
    })
    await board.reload()
    await board.getByRole('button', { name: '4 of 8 done' }).click()
    const dialog = board.getByRole('dialog', { name: 'Finished by week' })
    await expect(dialog.getByText('4 open · about 4 weeks at your recent pace')).toBeVisible()
    expect((await new AxeBuilder({ page: board }).include('[role=dialog]').analyze()).violations).toEqual([])
    await board.setViewportSize({ width: 320, height: 650 })
    expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  })
}
