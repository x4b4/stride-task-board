import AxeBuilder from '@axe-core/playwright'
import type { Locator, Page } from '@playwright/test'
import { card, expect } from './helpers'

const title = 'Design onboarding empty states'
const person = 'Casey International Product Research and Accessibility Coordination Zephyr'
const label = 'Quality Assurance International Product Regression Verification Indigo'

export async function compactTaskMenu(board: Page, phone: boolean) {
  const choose = async (target: Locator) => {
    await target.scrollIntoViewIfNeeded()
    if (phone) await target.tap()
    else await target.press('Enter')
  }
  const trigger = phone
    ? board.getByRole('button', { name: `Change “${title}”` }).filter({ visible: true })
    : card(board, title)
  const menu = board.getByRole('dialog', { name: `Change “${title}”` })
  const open = async () => {
    if (phone) await trigger.tap()
    else await trigger.press('m')
    await expect(menu).toBeVisible()
  }
  const groups = {
    people: menu.getByRole('group', { name: 'People' }),
    labels: menu.getByRole('group', { name: 'Labels' }),
  }
  const search = (noun: keyof typeof groups) => groups[noun].getByRole('searchbox', { name: `Find ${noun}` })
  const chip = (noun: keyof typeof groups, name: string) => groups[noun].getByRole('button', { name: new RegExp(name + '$') })
  const pressed = (noun: keyof typeof groups, name: string, on: boolean) => expect(chip(noun, name)).toHaveAttribute('aria-pressed', String(on))
  const fit = async () => expect.poll(() => menu.evaluate(el => {
    const rect = el.getBoundingClientRect()
    return rect.top >= 7 && rect.left >= 7 && rect.bottom <= innerHeight - 7 && rect.right <= innerWidth - 7 && el.scrollWidth <= el.clientWidth
  })).toBe(true)
  const saved = () => board.evaluate((title) => {
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    const task = state.tasks.find((t: { title: string }) => t.title === title)
    return {
      people: state.members.filter((m: { id: string }) => task.assignee_ids.includes(m.id)).map((m: { name: string }) => m.name),
      labels: state.labels.filter((l: { id: string }) => task.label_ids.includes(l.id)).map((l: { name: string }) => l.name),
      title: task.title, status: task.status, priority: task.priority, due: task.due_date,
      notes: task.description,
    }
  }, title)
  const before = await saved()
  await open()
  await expect(search('people')).toHaveCount(0)
  await expect(search('labels')).toHaveCount(0)
  await pressed('people', 'Mia Lopez', true)
  await pressed('labels', 'Design', true)
  await board.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
  await board.evaluate(({ person, label }) => {
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    for (let i = 0; i < 15; i++) {
      state.members.push({ ...state.members[0], id: 'menu-p' + i, name: i === 14 ? person : 'Test person ' + i })
      state.labels.push({ ...state.labels[0], id: 'menu-l' + i, name: i === 14 ? label : 'Test label ' + i })
    }
    localStorage.setItem('stride-demo', JSON.stringify(state))
  }, { person, label })
  await board.reload()
  await open()
  for (const [noun, name, initial, terms] of [
    ['people', person, 'Mia Lopez', 'ZEPHYR casey'],
    ['labels', label, 'Design', 'INDIGO quality'],
  ] as const) {
    await expect(search(noun)).toBeVisible()
    await pressed(noun, initial, true)
    await expect(chip(noun, name)).toHaveCount(0)
    await choose(groups[noun].getByRole('button', { name: new RegExp(`^Show \\d+ more ${noun}$`) }))
    await expect(chip(noun, name)).toBeVisible()
    await fit()
    await choose(groups[noun].getByRole('button', { name: `Show fewer ${noun}` }))
    await expect(chip(noun, name)).toHaveCount(0)
    await search(noun).fill(terms)
    await search(noun).press('Enter')
    await expect(menu).toBeVisible()
    await choose(chip(noun, name))
    await pressed(noun, name, true)
    await search(noun).fill(initial)
    await pressed(noun, name, true)
    if (!phone) {
      await choose(chip(noun, name))
      await expect(search(noun)).toBeFocused()
      await expect(chip(noun, name)).toHaveCount(0)
      await search(noun).fill(terms)
      await choose(chip(noun, name))
    }
    await search(noun).fill('unknown selection')
    await expect(groups[noun].getByText('No matches', { exact: true })).toBeVisible()
    await pressed(noun, initial, true)
    await pressed(noun, name, true)
    await fit()
  }
  if (!phone) {
    await search('people').focus()
    await board.keyboard.press('Tab')
    await expect(chip('people', 'Mia Lopez')).toBeFocused()
    await board.keyboard.press('Shift+Tab')
    await expect(search('people')).toBeFocused()
  }
  // The rest of the menu remains functional and reachable.
  await expect(menu.getByRole('button', { name: 'Copy task summary' })).toBeVisible()
  expect((await new AxeBuilder({ page: board }).include('[role=dialog]').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()).violations).toEqual([])
  await board.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
  await expect(trigger).toBeFocused()
  await expect.poll(saved).toEqual({ ...before, people: ['Mia Lopez', person], labels: ['Design', label] })
  await board.reload()
  await open()
  await pressed('people', person, true)
  await pressed('labels', label, true)
  await board.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
}
