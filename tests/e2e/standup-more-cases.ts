import AxeBuilder from '@axe-core/playwright'
import type { Locator, Page } from '@playwright/test'
import { expect } from './helpers'
import { startSelection } from './standup-selection-cases'

export async function standupMore(board: Page, phone: boolean) {
  // Add only disposable demo tasks; the current board and its sample tasks stay intact.
  await board.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('stride-demo')!)
    const example = data.tasks[0]
    const make = (who: string, count: number) => {
      const member = data.members.find((m: { name: string }) => m.name === who)
      for (let i = 1; i <= count; i++) data.tasks.push({
        ...example, id: `standup-more-${who}-${i}`, title: `Stand-up fixture ${who} ${i}`, description: '',
        status: 'todo', priority: 'normal', due_date: null, label_ids: [], assignee_ids: [member.id], position: i,
      })
      data.tasks.push({ ...data.tasks.at(-1), id: `outside-${who}`, title: `Outside fixture ${who}`, position: 100 })
    }
    make('Ava Chen', 5)
    make('Leo Park', 4)
    localStorage.setItem('stride-demo', JSON.stringify(data))
  })
  await board.reload()
  await board.getByLabel('Search tasks').filter({ visible: true }).fill('Stand-up fixture')
  const dialog = await startSelection(board)
  const upcoming = dialog.getByRole('region', { name: 'Up next', exact: true })
  const task = (name: string) => upcoming.getByRole('button', { name: `Stand-up fixture ${name}`, exact: true })
  const action = (target: Locator) => phone ? target.tap() : target.press('Enter')
  const toggle = (name: string) => upcoming.getByRole('button', { name, exact: true })
  const expectTitles = async (name: string, count: number) => {
    await expect(upcoming.locator('li > button')).toHaveText(Array.from({ length: count }, (_, i) => `Stand-up fixture ${name} ${i + 1}`))
    await expect(upcoming.getByText('Outside fixture', { exact: false })).toHaveCount(0)
  }
  await expect(dialog.getByRole('heading', { level: 2 })).toHaveText('Ava Chen')
  await expectTitles('Ava Chen', 3)
  const show = toggle('Show 2 more')
  await expect(show).toHaveAttribute('aria-expanded', 'false')
  if (phone) expect((await show.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  await action(show)
  await expect(toggle('Show less')).toHaveAttribute('aria-expanded', 'true')
  await expectTitles('Ava Chen', 5)
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  if (!phone) {
    await expect(toggle('Show less')).toBeFocused()
    await board.keyboard.press('Tab')
    await expect(task('Ava Chen 4')).toBeFocused()
  }
  expect((await new AxeBuilder({ page: board }).include('section[aria-label="Up next"]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations).toEqual([])
  await action(task('Ava Chen 4'))
  await expect(board.getByRole('dialog', { name: 'Task: Stand-up fixture Ava Chen 4' })).toBeVisible()
  await action(board.getByRole('dialog', { name: 'Task: Stand-up fixture Ava Chen 4' }).getByRole('button', { name: 'Close', exact: true }))
  await expect(dialog.getByRole('heading', { level: 2 })).toHaveText('Ava Chen')
  await expect(toggle('Show less')).toHaveAttribute('aria-expanded', 'true')
  await expectTitles('Ava Chen', 5)
  await action(toggle('Show less'))
  await expect(show).toHaveAttribute('aria-expanded', 'false')
  await expectTitles('Ava Chen', 3)
  if (!phone) await expect(show).toBeFocused()
  await action(show)
  await action(dialog.getByRole('button', { name: 'Leo Park' }))
  await expectTitles('Leo Park', 3)
  await expect(toggle('Show 1 more')).toHaveAttribute('aria-expanded', 'false')
  await action(toggle('Show 1 more'))
  await expectTitles('Leo Park', 4)
  await action(dialog.getByRole('button', { name: 'Ava Chen' }))
  await expectTitles('Ava Chen', 3)
  await action(show)
  await action(dialog.getByRole('button', { name: 'Close', exact: true }))
  await startSelection(board)
  await expectTitles('Ava Chen', 3)
  await expect(show).toHaveAttribute('aria-expanded', 'false')
}
