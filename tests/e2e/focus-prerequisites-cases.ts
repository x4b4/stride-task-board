import AxeBuilder from '@axe-core/playwright'
import type { Locator, Page } from '@playwright/test'
import { expect } from './helpers'

const act = (board: Page, button: Locator) => board.viewportSize()!.width <= 320 ? button.tap() : button.press('Enter')

export async function prerequisitesBeforeUrgentWork(board: Page) {
  await board.clock.setFixedTime(new Date(2026, 5, 10, 9))
  await board.evaluate(() => {
    // Only the disposable demo fixture: one matching urgent task waits through an unselected task.
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    const find = (title: string) => state.tasks.find((t: { title: string }) => t.title === title)
    const ready = find('Fix drag flicker in Safari')
    const bridge = find('Design onboarding empty states')
    const urgent = find('Let people reorder labels')
    const routine = find('Weekly digest email')
    ready.title = 'Focus ready prerequisite'
    ready.description = 'Takes 25m'
    ready.priority = 'low'
    ready.due_date = '2026-06-11'
    bridge.title = 'Outside link in chain'
    bridge.description = `Waiting on #${ready.id}`
    bridge.due_date = null
    urgent.title = 'Focus waiting urgent'
    urgent.description = `Waiting on #${bridge.id}`
    urgent.priority = 'high'
    urgent.due_date = '2026-06-09'
    routine.title = 'Focus ready routine'
    routine.description = 'Takes 25m'
    routine.priority = 'normal'
    routine.due_date = '2026-06-10'
    localStorage.setItem('stride-demo', JSON.stringify(state))
  })
  await board.reload()
  const search = board.getByLabel('Search tasks').filter({ visible: true })
  const opener = board.getByRole('button', { name: 'What now?' })
  const dialog = board.getByRole('dialog', { name: 'What now?' })
  await search.fill('Focus ready')
  await act(board, opener)
  await act(board, dialog.getByRole('button', { name: '30m', exact: true }))
  await expect(dialog.getByRole('listitem')).toHaveCount(1)
  await expect(dialog.getByText('Focus ready routine')).toBeVisible()
  await expect(dialog.getByText('Helps unblock')).toHaveCount(0)
  await act(board, dialog.getByRole('button', { name: 'Close' }))
  await expect(dialog).toHaveCount(0)

  await search.fill('Focus')
  await act(board, opener)
  await act(board, dialog.getByRole('button', { name: '30m', exact: true }))
  await expect(dialog.getByRole('listitem')).toHaveCount(1)
  await expect(dialog.getByText('Focus ready prerequisite')).toBeVisible()
  await expect(dialog.getByText('Helps unblock')).toBeVisible()
  await expect(dialog.getByText('Focus waiting urgent')).toHaveCount(0)
  await expect(dialog.getByText('Outside link in chain')).toHaveCount(0)
  await expect(dialog.getByRole('status')).toHaveText('1 task · 25m · 5m left')
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  expect((await new AxeBuilder({ page: board }).include('[role=dialog]').withTags(['wcag2a', 'wcag2aa']).analyze()).violations).toEqual([])
  await act(board, dialog.getByRole('button', { name: 'Start', exact: true }))
  await expect(board.getByRole('dialog', { name: 'Focus: Focus ready prerequisite' })).toBeVisible()
  await expect(board.getByRole('dialog', { name: 'Focus: Focus ready prerequisite' }).getByRole('heading')).toHaveText('Focus ready prerequisite')
}
