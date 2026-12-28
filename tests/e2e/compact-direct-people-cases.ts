import AxeBuilder from '@axe-core/playwright'
import type { Locator, Page } from '@playwright/test'
import { card, expect } from './helpers'

const title = 'Design onboarding empty states'
const name = 'Casey International Product Research and Accessibility Coordination Zephyr'

export async function compactDirectPeople(board: Page, phone: boolean) {
  const choose = async (target: Locator) => {
    await target.scrollIntoViewIfNeeded()
    if (phone) await target.tap()
    else await target.press('Enter')
  }
  const trigger = card(board, title).getByRole('button', { name: /Change people/ })
  const menu = board.getByRole('dialog', { name: `Change “${title}”` })
  const search = menu.getByRole('searchbox', { name: 'Find people' })
  const person = (p: string) => menu.getByRole('button', { name: new RegExp(p + '$') })
  const assign = (p: string, selected: boolean) => expect(person(p)).toHaveAttribute('aria-pressed', String(selected))
  const fit = async () => expect.poll(async () => menu.evaluate((el) => {
    const rect = el.getBoundingClientRect()
    return rect.top >= 7 && rect.left >= 7 && rect.bottom <= innerHeight - 7 && rect.right <= innerWidth - 7 && el.scrollWidth <= el.clientWidth
  })).toBe(true)
  await choose(trigger)
  await expect(search).toHaveCount(0)
  await expect(menu.getByRole('button', { name: 'Mia Lopez', exact: true })).toBeVisible()
  await board.keyboard.press('Escape')

  await board.evaluate((name) => {
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    for (let i = 0; i < 14; i++) state.members.push({ ...state.members[0], id: 'direct-person-' + i, name: i === 13 ? name : 'Test person ' + i })
    localStorage.setItem('stride-demo', JSON.stringify(state))
  }, name)
  await board.reload()
  await choose(trigger)
  await expect(search).toBeVisible()
  await expect(person(name)).toHaveCount(0)
  await assign('Mia Lopez', true)
  await fit()
  if (!phone) {
    await search.focus()
    await board.keyboard.press('Shift+Tab')
    await expect(menu.getByRole('button', { name: /^Show \d+ more people$/ })).toBeFocused()
    await board.keyboard.press('Tab')
    await expect(search).toBeFocused()
  }
  const more = menu.getByRole('button', { name: /^Show \d+ more people$/ })
  await choose(more)
  await fit()
  await expect(person(name)).toBeVisible()
  await choose(menu.getByRole('button', { name: 'Show fewer people' }))
  await fit()
  await expect(person(name)).toHaveCount(0)
  await search.fill('ZEPHYR casey')
  await expect(person(name)).toBeVisible()
  await assign('Mia Lopez', true) // Already assigned, although outside the query.
  await choose(person(name))
  await assign(name, true)
  await search.fill('Mia')
  await assign(name, true)
  if (!phone) {
    await choose(person(name))
    await expect(search).toBeFocused()
    await expect(person(name)).toHaveCount(0)
    await search.fill('casey zephyr')
    await choose(person(name))
  }
  await search.fill('no matching person')
  await expect(menu.getByText('No matches', { exact: true })).toBeVisible()
  await assign(name, true)
  await assign('Mia Lopez', true)
  await fit()
  expect((await new AxeBuilder({ page: board }).include('[role=dialog]').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()).violations).toEqual([])
  await board.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
  await expect(trigger).toBeFocused()
  await board.reload()
  await choose(trigger)
  await assign(name, true)
  await board.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
  if (!phone) {
    // The list uses the same direct control as the board.
    await board.getByRole('button', { name: 'List view' }).click()
    const row = board.getByRole('listitem').filter({ hasText: title })
    const listTrigger = row.getByRole('button', { name: /Change people/ })
    await choose(listTrigger)
    await expect(search).toBeVisible()
    await assign(name, true)
    await search.fill('test person 12')
    await choose(person('Test person 12'))
    await assign('Test person 12', true)
    await board.keyboard.press('Escape')
    await expect(menu).toHaveCount(0)
    await expect(listTrigger).toBeFocused()
  }
}
