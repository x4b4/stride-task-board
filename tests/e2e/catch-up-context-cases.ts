import AxeBuilder from '@axe-core/playwright'
import type { Locator, Page } from '@playwright/test'
import { expect } from './helpers'

export async function catchUpContext(board: Page, colorScheme: 'light' | 'dark', phone: boolean) {
  await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
  if (phone) await board.setViewportSize({ width: 320, height: 650 })
  const dates = await board.evaluate(() => {
    const iso = (offset: number) => {
      const d = new Date()
      d.setDate(d.getDate() + offset)
      return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
    }
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    const find = (title: string) => state.tasks.find((t: { title: string }) => t.title === title)
    const blocked = find('Let people reorder labels')
    const clear = find('Weekly digest email')
    const estimated = find('Interview five people about weekly planning')
    const hidden = find('Fix drag flicker in Safari')
    const other = find('Design onboarding empty states')
    const dates = { first: iso(-9), second: iso(-5), third: iso(-2), today: iso(0), hidden: hidden.due_date }
    blocked.title = 'Catch context blocked task'
    blocked.due_date = dates.first
    blocked.description = `Takes 2h\n\nWaiting on #${hidden.id}\nWaiting on #${other.id}`
    clear.title = 'Catch context clear task'
    clear.due_date = dates.second
    estimated.title = 'Catch context estimated task'
    estimated.due_date = dates.third
    estimated.description = 'Takes 1h 30m'
    localStorage.setItem('stride-demo', JSON.stringify(state))
    return dates
  })
  await board.reload()
  await board.getByLabel('Search tasks').filter({ visible: true }).fill('Catch context')
  const act = (locator: Locator) => phone ? locator.tap() : locator.press('Enter')
  await act(board.getByRole('button', { name: 'Catch up' }))
  const dialog = board.getByRole('dialog', { name: 'Catch up' })
  const active = (title: string) => expect(dialog.getByTitle('Open the task')).toHaveText(title)
  const persisted = () => board.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    return ['Catch context blocked task', 'Catch context clear task', 'Catch context estimated task', 'Fix drag flicker in Safari'].map((title) => state.tasks.find((task: { title: string }) => task.title === title).due_date)
  })
  await active('Catch context blocked task')
  await expect(dialog.getByText('2h needed', { exact: true })).toBeVisible()
  await expect(dialog.getByText('Waiting on 2 tasks', { exact: true })).toBeVisible()
  await expect(dialog.getByText('Fix drag flicker in Safari', { exact: true })).toHaveCount(0)
  await expect(dialog.getByText('Design onboarding empty states', { exact: true })).toHaveCount(0)
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  expect((await new AxeBuilder({ page: board }).include('[aria-label="Catch up"]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations).toEqual([])
  await expect.poll(persisted).toEqual([dates.first, dates.second, dates.third, dates.hidden])

  await act(dialog.getByRole('button', { name: 'Skip', exact: true }))
  await active('Catch context clear task')
  await expect(dialog.getByText(/needed|Waiting on/)).toHaveCount(0)
  await act(dialog.getByRole('button', { name: 'Back', exact: true }))
  await active('Catch context blocked task')
  await expect(dialog.getByText('Waiting on 2 tasks', { exact: true })).toBeVisible()
  await act(dialog.getByRole('button', { name: 'Today', exact: true }))
  await active('Catch context clear task')
  await expect(dialog.getByText(/needed|Waiting on/)).toHaveCount(0)
  await act(dialog.getByRole('button', { name: 'Skip', exact: true }))
  await active('Catch context estimated task')
  await expect(dialog.getByText('1h 30m needed', { exact: true })).toBeVisible()
  await expect(dialog.getByText(/Waiting on/)).toHaveCount(0)
  await expect.poll(persisted).toEqual([dates.today, dates.second, dates.third, dates.hidden])

  await act(dialog.getByRole('button', { name: 'Back', exact: true }))
  await active('Catch context clear task')
  await act(dialog.getByRole('button', { name: 'Back', exact: true }))
  await active('Catch context blocked task')
  await expect(dialog.getByText('2h needed', { exact: true })).toBeVisible()
  await expect(dialog.getByText('Waiting on 2 tasks', { exact: true })).toBeVisible()
  await expect.poll(persisted).toEqual([dates.first, dates.second, dates.third, dates.hidden])
}
