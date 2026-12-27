import type { Page } from '@playwright/test'
import { card, expect } from './helpers'

export async function quotedSearch(board: Page, phone: boolean) {
  if (phone) await board.setViewportSize({ width: 320, height: 720 })
  await board.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    const member = state.members[0], label = state.labels[0]
    state.members.push(
      { ...member, id: 'exact-person', name: 'Smith, Jane' },
      { ...member, id: 'similar-person', name: 'Smith, Janet' },
    )
    state.labels.push(
      { ...label, id: 'exact-label', name: 'QA; Review' },
      { ...label, id: 'similar-label', name: 'QA; Reviewer' },
    )
    const assign = (title: string, person: string, tag: string) => {
      const task = state.tasks.find((t: { title: string }) => t.title === title)
      task.assignee_ids = [person]
      task.label_ids = [tag]
    }
    assign('Design onboarding empty states', 'exact-person', 'exact-label')
    assign('Interview five people about weekly planning', 'similar-person', 'similar-label')
    assign('Let people reorder labels', 'exact-person', 'similar-label')
    localStorage.setItem('stride-demo', JSON.stringify(state))
  })
  await board.reload()
  const search = board.getByRole('combobox', { name: 'Search tasks', exact: true }).filter({ visible: true })
  const options = board.getByRole('listbox', { name: 'Filters' }).getByRole('option')
  const person = board.getByRole('button', { name: 'Remove filter: Smith, Jane', exact: true })
  const label = board.getByRole('button', { name: 'Remove filter: QA; Review', exact: true })

  await search.fill('@"Smith, Jane"')
  await expect(options).toHaveCount(1)
  await expect(options.first()).toContainText('Smith, Jane')
  if (phone) await options.first().tap()
  else await search.press('Enter')
  await expect(person).toBeVisible()
  await expect(search).toHaveValue('')
  await expect(card(board, 'Design onboarding empty states')).toBeVisible()
  await expect(card(board, 'Let people reorder labels')).toBeVisible()
  await expect(card(board, 'Interview five people about weekly planning')).toHaveCount(0)

  // A trailing space selects the exact smart-quoted label, intersecting both filters.
  await search.fill('Design #“QA; Review” ')
  await expect(label).toBeVisible()
  await expect(search).toHaveValue('Design ')
  await expect(card(board, 'Design onboarding empty states')).toBeVisible()
  await expect(card(board, 'Let people reorder labels')).toHaveCount(0)
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  if (phone) await board.getByRole('button', { name: 'Clear all', exact: true }).tap()
  else await board.getByRole('button', { name: 'Clear all', exact: true }).click()

  for (const literal of ['@"Smith, Jan" ', '@"Unclosed #bug ', '#“Unknown @mia ']) {
    await search.fill(literal)
    await expect(search).toHaveValue(literal)
    await expect(options).toHaveCount(0)
    await expect(board.getByRole('button', { name: /^Remove filter:/ })).toHaveCount(0)
  }
}
