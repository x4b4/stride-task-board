import AxeBuilder from '@axe-core/playwright'
import type { Locator, Page } from '@playwright/test'
import { card, expect } from './helpers'

const longPerson = 'Casey International Product Research and Accessibility Zephyr'
const longLabel = 'Quality Assurance Indigo'

export async function compactFilters(board: Page, phone: boolean) {
  const act = async (target: Locator, checkbox = false) => {
    await target.scrollIntoViewIfNeeded()
    if (phone) await target.tap()
    else await target.press(checkbox ? 'Space' : 'Enter')
  }
  const filter = board.getByRole('button', { name: /^Filter/ })
  const people = board.getByRole('searchbox', { name: 'Find people to filter' })
  const labels = board.getByRole('searchbox', { name: 'Find labels to filter' })
  const checkbox = (name: string) => board.getByRole('checkbox', { name, exact: true })
  const person = checkbox(longPerson)
  const label = checkbox(longLabel)

  await act(filter)
  await expect(people).toHaveCount(0)
  await expect(labels).toHaveCount(0)
  await expect(checkbox('Mia Lopez')).toBeVisible()
  await act(filter)

  // Only disposable demo fixtures: one card matches both of the hidden choices.
  await board.evaluate(({ longPerson, longLabel }) => {
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    for (let i = 0; i < 10; i++) {
      state.members.push({ ...state.members[0], id: 'filter-p' + i, name: i === 9 ? longPerson : 'Test person ' + i })
      state.labels.push({ ...state.labels[0], id: 'filter-l' + i, name: i === 9 ? longLabel : 'Test label ' + i })
    }
    const task = state.tasks.find((t: { title: string }) => t.title === 'Weekly digest email')
    task.assignee_ids = ['filter-p9']
    task.label_ids = ['filter-l9']
    localStorage.setItem('stride-demo', JSON.stringify(state))
  }, { longPerson, longLabel })
  await board.reload()
  await expect(card(board, 'Weekly digest email')).toBeVisible()
  await act(filter)
  await expect(people).toBeVisible()
  await expect(labels).toBeVisible()
  await expect(person).toHaveCount(0)
  await expect(label).toHaveCount(0)
  await expect(checkbox('Nobody')).toBeVisible()
  await expect(checkbox('No label')).toBeVisible()

  const more = board.getByRole('button', { name: /^Show \d+ more people$/ })
  await expect(more).toHaveAttribute('aria-expanded', 'false')
  await act(more)
  await expect(person).toBeVisible()
  await act(board.getByRole('button', { name: 'Show fewer people' }))
  await expect(person).toHaveCount(0)

  await people.fill('zePHYR casey')
  await expect(person).toBeVisible()
  await expect(checkbox('Mia Lopez')).toHaveCount(0)
  await act(person, true)
  await expect(person).toBeChecked()
  await expect(card(board, 'Weekly digest email')).toBeVisible()
  await expect(board.locator('[data-task]')).toHaveCount(1)
  await expect(board.getByLabel('Search tasks').filter({ visible: true })).toHaveValue('')
  await people.fill('Mia')
  await expect(person).toBeChecked()
  await expect(checkbox('Mia Lopez')).toBeVisible()
  if (!phone) {
    await act(person, true)
    await expect(person).toHaveCount(0)
    await expect(people).toBeFocused()
    await people.fill('zephyr')
    await act(person, true)
  }
  await people.fill('no matching name')
  await expect(board.getByRole('group', { name: 'Assignee' }).getByRole('status')).toHaveText('No matches')
  await expect(person).toBeChecked()
  await expect(checkbox('Nobody')).toBeVisible()
  await people.fill('')

  await labels.fill('indigo QUALITY')
  await act(label, true)
  await expect(label).toBeChecked()
  await expect(board.locator('[data-task]')).toHaveCount(1)
  await labels.fill('Bug')
  await expect(label).toBeChecked()
  await expect(checkbox('Bug')).toBeVisible()
  await labels.fill('')
  await expect(label).toBeChecked()
  await expect(checkbox('No label')).toBeVisible()

  // The full name and special values remain available without overflow.
  for (const groupName of ['Assignee', 'Label']) {
    const group = board.getByRole('group', { name: groupName, exact: true })
    expect(await group.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  }
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  expect((await new AxeBuilder({ page: board }).include('[role=group][aria-label="Assignee"]').include('[role=group][aria-label="Label"]').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()).violations).toEqual([])

  // Saved filters still capture the real selection, not the menu search text.
  await board.getByLabel('Save current search and filters').fill('Exact research')
  await act(board.getByRole('button', { name: 'Save', exact: true }))
  await act(board.getByRole('button', { name: 'Clear filters', exact: true }))
  await expect(board.locator('[data-task]')).toHaveCount(8)
  await act(board.getByRole('button', { name: 'Exact research', exact: true }))
  await expect(person).toBeChecked()
  await expect(label).toBeChecked()
  await expect(board.locator('[data-task]')).toHaveCount(1)
  await expect(card(board, 'Weekly digest email')).toBeVisible()
  await act(filter)

  // Reopening starts with the compact view and retains checked choices.
  await act(filter)
  await expect(labels).toHaveValue('')
  await expect(people).toHaveValue('')
  await expect(person).toBeChecked()
  await expect(label).toBeChecked()
}
