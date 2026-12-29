import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { card, expect } from './helpers'

/** A repeated title must identify the intended task even when the board is filtered. */
export async function commandContext(board: Page, phone: boolean) {
  const target = await board.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    const find = (title: string) => state.tasks.find((task: { title: string }) => task.title === title)
    const a = find('Design onboarding empty states')
    const b = find('Interview five people about weekly planning')
    const c = find('Pick a name and draw the logo')
    a.title = b.title = c.title = 'Review notes'
    a.description = 'First project'
    a.due_date = '2030-01-11'
    a.priority = 'high'
    b.description = 'Second project'
    b.due_date = null
    b.label_ids = []
    localStorage.setItem('stride-demo', JSON.stringify(state))
    return b.id as string
  })
  await board.reload()
  await expect(card(board, 'Review notes')).toHaveCount(3)
  await board.getByLabel('Search tasks').filter({ visible: true }).fill('Weekly digest')
  await expect(card(board, 'Review notes')).toHaveCount(0)
  if (phone) {
    await board.getByLabel('Open menu').tap()
    await board.getByRole('button', { name: /^Jump to/ }).tap()
  } else await board.keyboard.press('ControlOrMeta+k')
  const dialog = board.getByRole('dialog', { name: 'Command menu' })
  const search = dialog.getByRole('combobox', { name: 'Search tasks and actions' })
  await search.fill('Review notes')
  const options = dialog.getByRole('option')
  await expect(options).toHaveCount(3)
  const first = options.filter({ hasText: 'Mia Lopez' })
  const second = options.filter({ hasText: 'Nobody assigned' })
  await expect(first).toContainText('Due Jan 11, 2030 · Mia Lopez · Design · High priority')
  await expect(second).toContainText('No date · Nobody assigned · No labels · Low priority')
  await expect(options.filter({ hasText: 'Done' })).toHaveText('Review notesDone')
  // Wrap the compact context on narrow screens rather than hide its distinguishing fields.
  for (const option of [first, second]) {
    expect(await option.locator('span[title]').evaluate(el => el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1)).toBe(true)
  }
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  expect((await new AxeBuilder({ page: board }).include('[aria-label="Command menu"]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations).toEqual([])
  if (phone) await second.tap()
  else {
    const id = await second.getAttribute('id')
    for (let i = 0; i < 3 && await search.getAttribute('aria-activedescendant') !== id; i++) await search.press('ArrowDown')
    await expect(search).toHaveAttribute('aria-activedescendant', id!)
    await search.press('Enter')
  }
  await expect(board).toHaveURL(new RegExp('#task=' + target + '$'))
  await expect(board.getByRole('dialog', { name: 'Task: Review notes' })).toContainText('Second project')
  await expect(dialog).toHaveCount(0)
}
