import AxeBuilder from '@axe-core/playwright'
import type { Locator, Page } from '@playwright/test'
import { card, expect } from './helpers'

const FIRST = 'Design onboarding empty states'
const SECOND = 'Let people reorder labels'
const PERSON = 'Casey International Product Research and Accessibility Coordination Zephyr'
const LABEL = 'Quality Assurance International Product Regression Verification Indigo'

export async function bulkNameSearch(board: Page, phone: boolean, list: boolean) {
  const act = async (locator: Locator, key = 'Enter') => {
    if (phone) await locator.tap()
    else await locator.press(key)
  }
  const bar = board.getByRole('group', { name: 'Selected tasks' })
  const pick = (title: string) => board.getByRole('checkbox', { name: title, exact: true })
  const select = async () => {
    if (list) {
      const view = board.getByRole('button', { name: 'List view' })
      if (await view.getAttribute('aria-pressed') !== 'true') await act(view)
      await act(board.getByRole('button', { name: 'Select', exact: true }))
      // In the phone list the entire row label is deliberately the touch target.
      if (phone) await board.getByText(FIRST, { exact: true }).tap()
      else await act(pick(FIRST), 'Space')
    } else if (phone) {
      await board.getByLabel(`Change “${FIRST}”`).tap()
      await act(board.getByRole('button', { name: 'Select', exact: true }))
    } else await card(board, FIRST).press('x')
    if (list && phone) await board.getByText(SECOND, { exact: true }).tap()
    else await act(pick(SECOND), 'Space')
    await expect(bar.getByText('2 selected', { exact: true })).toBeVisible()
  }
  const menu = (noun: string) => bar.getByRole('button', { name: noun, exact: true })
  const search = (noun: string) => bar.getByRole('searchbox', { name: `Find ${noun.toLowerCase()}` })
  await select()
  // Small teams keep the familiar choices with no extra search box.
  for (const noun of ['People', 'Labels']) {
    await act(menu(noun))
    await expect(menu(noun)).toHaveAttribute('aria-expanded', 'true')
    await expect(search(noun)).toHaveCount(0)
    await board.keyboard.press('Escape')
    await expect(menu(noun)).toBeFocused()
  }
  await act(bar.getByRole('button', { name: 'Done', exact: true }))

  await board.evaluate(({ FIRST, PERSON, LABEL }) => {
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    for (let i = 0; i < 22; i++) {
      state.members.push({ ...state.members[0], id: 'bulk-m-' + i, name: i === 21 ? PERSON : 'Test team member ' + i })
      state.labels.push({ ...state.labels[0], id: 'bulk-l-' + i, name: i === 21 ? LABEL : 'Test category ' + i })
    }
    // The target starts on only one selected task: both add and remove must be offered.
    const first = state.tasks.find((task: { title: string }) => task.title === FIRST)
    first.assignee_ids.push('bulk-m-21')
    first.label_ids.push('bulk-l-21')
    localStorage.setItem('stride-demo', JSON.stringify(state))
  }, { FIRST, PERSON, LABEL })
  await board.reload()
  await select()

  type Saved = { title: string; assignees: string[]; labels: string[]; description: string | null; due: string | null; status: string; priority: string }
  // Compare all tasks, excluding timestamps legitimately touched by saves and Undo.
  const saved = () => board.evaluate((): Saved[] => {
    const store = JSON.parse(localStorage.getItem('stride-demo')!)
    return store.tasks.map((task: { title: string; assignee_ids: string[]; label_ids: string[]; description: string | null; due_date: string | null; status: string; priority: string }) => ({
      title: task.title, assignees: task.assignee_ids, labels: task.label_ids, description: task.description,
      due: task.due_date, status: task.status, priority: task.priority,
    }))
  })
  const before = await saved()
  for (const { noun, name, query, add, remove, field, id } of [
    { noun: 'People', name: PERSON, query: 'ZEPHYR casey', add: 'Assign', remove: 'Remove', field: 'assignees', id: 'bulk-m-21' },
    { noun: 'Labels', name: LABEL, query: 'INDIGO quality', add: 'Add', remove: 'Remove', field: 'labels', id: 'bulk-l-21' },
  ] as const) {
    const trigger = menu(noun)
    const box = search(noun)
    const addChoice = bar.getByRole('button', { name: `${add} ${name}`, exact: true })
    const removeChoice = bar.getByRole('button', { name: `${remove} ${name}`, exact: true })
    const generic = bar.getByRole('button', { name: noun === 'People' ? 'Assign Test team member 0' : 'Add Test category 0', exact: true })
    const open = async () => {
      await act(trigger)
      await expect(box).toHaveValue('')
      if (!phone) await expect(box).toBeFocused()
      await expect(generic).toBeVisible()
      await box.fill(query)
      await expect(addChoice).toBeVisible()
      await expect(removeChoice).toBeVisible()
      await expect(generic).toHaveCount(0)
      expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    }
    await open()
    const panel = box.locator('xpath=ancestor::*[contains(@class, "shadow-overlay")][1]')
    expect(await panel.evaluate(el => {
      const rect = el.getBoundingClientRect()
      return rect.left >= 0 && rect.right <= innerWidth + 1 && el.scrollWidth <= el.clientWidth
    })).toBe(true)
    if (phone) expect((await box.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    await box.fill('no such name exists')
    await expect(bar.getByText('No matches', { exact: true })).toBeVisible()
    await expect(addChoice).toHaveCount(0)
    await expect(removeChoice).toHaveCount(0)
    await box.fill(query)
    if (!phone) {
      await box.press('Tab')
      await expect(addChoice).toBeFocused()
    }
    expect((await new AxeBuilder({ page: board }).include('[aria-label="Selected tasks"]').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()).violations).toEqual([])
    await act(addChoice)
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    if (!phone) await expect(trigger).toBeFocused()
    const withAdded = before.map(task => task.title === SECOND ? { ...task, [field]: [...task[field], id] } : task)
    await expect.poll(saved).toEqual(withAdded)
    await act(board.getByRole('button', { name: 'Undo', exact: true }).first())
    await expect.poll(saved).toEqual(before)

    await open()
    await act(removeChoice)
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    if (!phone) await expect(trigger).toBeFocused()
    const without = before.map(task => task.title === FIRST ? { ...task, [field]: task[field].filter(value => value !== id) } : task)
    await expect.poll(saved).toEqual(without)
    await act(board.getByRole('button', { name: 'Undo', exact: true }).first())
    await expect.poll(saved).toEqual(before)
    await open()
    await board.keyboard.press('Escape')
    await expect(trigger).toBeFocused()
  }
  await expect(bar.getByText('2 selected', { exact: true })).toBeVisible()
  await act(bar.getByRole('button', { name: 'Done', exact: true }))
  await expect(bar).toHaveCount(0)
  await board.reload()
  await expect.poll(saved).toEqual(before)
}
