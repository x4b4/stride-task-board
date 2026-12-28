import AxeBuilder from '@axe-core/playwright'
import type { Locator, Page } from '@playwright/test'
import { card, expect } from './helpers'

const longPerson = 'Casey International Product Research and Accessibility Coordination Zephyr'
const longLabel = 'Quality Assurance International Product Regression Verification Indigo'
const title = 'Large board picker check'

export async function compactPickers(board: Page, phone: boolean) {
  const choose = async (target: Locator) => {
    await target.scrollIntoViewIfNeeded()
    if (phone) await target.tap()
    else await target.press('Enter')
  }
  const open = async () => {
    if (phone) await board.getByRole('button', { name: /^New task/ }).tap()
    else await board.keyboard.press('c')
    return board.getByRole('dialog', { name: 'Create task' })
  }
  const chip = (dialog: Locator, name: string) => dialog.getByRole('button', { name: new RegExp(name + '$') })
  const people = (dialog: Locator) => dialog.getByRole('searchbox', { name: 'Find people' })
  const labels = (dialog: Locator) => dialog.getByRole('searchbox', { name: 'Find labels' })
  const pressed = (target: Locator, value: boolean) => expect(target).toHaveAttribute('aria-pressed', String(value))
  const persisted = () => board.evaluate((title) => {
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    const task = state.tasks.find((t: { title: string }) => t.title === title)
    return task ? {
      people: state.members.filter((m: { id: string }) => task.assignee_ids.includes(m.id)).map((m: { name: string }) => m.name),
      labels: state.labels.filter((l: { id: string }) => task.label_ids.includes(l.id)).map((l: { name: string }) => l.name),
    } : null
  }, title)

  // Keep the ordinary small-board form simple.
  const small = await open()
  await expect(people(small)).toHaveCount(0)
  await expect(labels(small)).toHaveCount(0)
  await expect(chip(small, 'Mia Lopez')).toBeVisible()
  await choose(chip(small, 'Cancel'))

  await board.evaluate(({ longPerson, longLabel }) => {
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    for (let i = 0; i < 10; i++) {
      state.members.push({ ...state.members[0], id: 'picker-p' + i, name: i === 9 ? longPerson : 'Test person ' + i })
      state.labels.push({ ...state.labels[0], id: 'picker-l' + i, name: i === 9 ? longLabel : 'Test label ' + i })
    }
    localStorage.setItem('stride-demo', JSON.stringify(state))
  }, { longPerson, longLabel })
  await board.reload()
  await expect(card(board, 'Weekly digest email')).toBeVisible()
  const dialog = await open()
  await dialog.getByLabel('Task title').fill(title)
  await expect(people(dialog)).toBeVisible()
  await expect(labels(dialog)).toBeVisible()
  const person = chip(dialog, longPerson)
  const label = chip(dialog, longLabel)
  await expect(person).toHaveCount(0)
  await expect(label).toHaveCount(0)
  const more = dialog.getByRole('button', { name: /^Show \d+ more people$/ })
  await expect(more).toHaveAttribute('aria-expanded', 'false')
  await choose(more)
  await expect(person).toBeVisible()
  await choose(dialog.getByRole('button', { name: 'Show fewer people' }))
  await expect(person).toHaveCount(0)

  // Out-of-order search words, case-insensitive. Plain Enter must not create the task.
  await people(dialog).fill('ZEPHYR casey')
  await people(dialog).press('Enter')
  await expect(dialog).toBeVisible()
  await expect(person).toBeVisible()
  await expect(chip(dialog, 'Mia Lopez')).toHaveCount(0)
  await choose(person)
  await pressed(person, true)
  await people(dialog).fill('Mia')
  await expect(person).toBeVisible() // A chosen item is never hidden by search.
  if (!phone) {
    await choose(person)
    await expect(person).toHaveCount(0)
    await expect(people(dialog)).toBeFocused()
    await people(dialog).fill('casey zephyr')
    await choose(person)
    await people(dialog).fill('Mia')
  }
  await choose(chip(dialog, 'Mia Lopez'))
  await pressed(chip(dialog, 'Mia Lopez'), true)
  await pressed(person, true)
  await people(dialog).fill('no such person')
  await expect(dialog.getByText('No matches', { exact: true })).toBeVisible()
  await pressed(person, true)
  await pressed(chip(dialog, 'Mia Lopez'), true)
  await people(dialog).fill('')

  await labels(dialog).fill('INDIGO quality')
  await expect(label).toBeVisible()
  await choose(label)
  await pressed(label, true)
  await labels(dialog).fill('Bug')
  await choose(chip(dialog, 'Bug'))
  await pressed(label, true)
  await pressed(chip(dialog, 'Bug'), true)
  await labels(dialog).fill('')
  // Long names remain accessible without wider chips or a wider task form.
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  for (const long of [person, label]) {
    await long.scrollIntoViewIfNeeded()
    const box = (await long.boundingBox())!
    const panel = (await dialog.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(panel.x)
    expect(box.x + box.width).toBeLessThanOrEqual(panel.x + panel.width)
  }
  expect((await new AxeBuilder({ page: board }).include('[role=dialog]').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()).violations).toEqual([])
  await choose(dialog.getByRole('button', { name: /^Create task/ }))
  await expect(dialog).toHaveCount(0)
  await expect.poll(persisted).toEqual({ people: ['Mia Lopez', longPerson], labels: ['Bug', longLabel] })

  await board.reload()
  await choose(card(board, title))
  const drawer = board.getByRole('dialog', { name: title })
  await pressed(chip(drawer, longPerson), true)
  await pressed(chip(drawer, longLabel), true)
  await labels(drawer).fill('Test label 7')
  await pressed(chip(drawer, longLabel), true)
  await choose(chip(drawer, longLabel))
  await expect(chip(drawer, longLabel)).toHaveCount(0)
  await choose(chip(drawer, 'Test label 7'))
  await expect.poll(persisted).toEqual({ people: ['Mia Lopez', longPerson], labels: ['Bug', 'Test label 7'] })
  expect(await drawer.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await choose(chip(drawer, 'Close'))
  await board.reload()
  await choose(card(board, title))
  await pressed(chip(drawer, 'Test label 7'), true)
  await pressed(chip(drawer, longPerson), true)
}
