import type { Locator, Page } from '@playwright/test'
import { card, expect } from './helpers'

const PARENT = 'Design onboarding empty states'
const STEP = 'Empty columns'
const press = (locator: Locator, phone: boolean) => phone ? locator.tap() : locator.press('Enter')
const toast = (page: Page, title: string) => page.locator('[data-sonner-toast]').filter({ hasText: title })
const saved = (page: Page) => page.evaluate(({ parent, step }) => {
  const state = JSON.parse(localStorage.getItem('stride-demo')!)
  const original = state.tasks.find((t: { title: string }) => t.title === parent)
  return {
    parent: original?.description ?? null,
    copies: state.tasks.filter((t: { title: string }) => t.title === step).length,
  }
}, { parent: PARENT, step: STEP })
const failWrite = (page: Page) => page.evaluate(step => {
  const real = window.structuredClone
  window.structuredClone = (value, options) => {
    // The task has already been created; fail the next change to its parent's
    // checklist, not the creation itself.
    if (value && typeof value === 'object' && 'tasks' in value &&
        (value as { tasks: { title: string }[] }).tasks.some(t => t.title === step)) throw new Error('Offline')
    return real(value, options)
  }
  Object.assign(window, { goOnline: () => (window.structuredClone = real) })
}, STEP)
const restoreWrite = (page: Page) => page.evaluate(() => (window as unknown as { goOnline: () => void }).goOnline())
const prepare = async (page: Page, phone: boolean) => {
  if (phone) await page.setViewportSize({ width: 320, height: 720 })
  await press(card(page, PARENT), phone)
  const panel = page.getByRole('dialog', { name: 'Task: ' + PARENT })
  await expect(panel.getByRole('checkbox', { name: STEP })).toBeVisible()
  return panel
}
const promote = (panel: Locator, phone: boolean) => press(panel.getByRole('button', { name: 'Make “' + STEP + '” its own task' }), phone)

export async function failedRemoval(page: Page, phone: boolean) {
  const panel = await prepare(page, phone)
  const before = await saved(page)
  await failWrite(page)
  await promote(panel, phone)
  await expect(page.getByText('Task created; checklist unchanged')).toBeVisible()
  await expect(panel.getByRole('checkbox', { name: STEP })).toHaveCount(1)
  await expect(toast(page, 'Now its own task')).toHaveCount(0)
  await restoreWrite(page)
  expect(await saved(page)).toEqual({ parent: before.parent, copies: 1 })
  await press(panel.getByRole('button', { name: 'Close', exact: true }), phone)
  await page.reload()
  await expect(card(page, STEP)).toBeVisible()
  await press(card(page, PARENT), phone)
  await expect(panel.getByRole('checkbox', { name: STEP })).toHaveCount(1)
}

export async function failedRestore(page: Page, phone: boolean) {
  const panel = await prepare(page, phone)
  await promote(panel, phone)
  const action = toast(page, 'Now its own task').getByRole('button', { name: 'Undo' })
  await expect(action).toBeVisible()
  const moved = await saved(page)
  expect(moved.parent).not.toContain(STEP)
  await press(panel.getByRole('button', { name: 'Close', exact: true }), phone)
  await expect(card(page, STEP)).toBeVisible()
  await failWrite(page)
  await press(action, phone)
  await expect(page.getByText('Couldn’t restore the step; task kept')).toBeVisible()
  await restoreWrite(page)
  await expect(card(page, STEP)).toBeVisible()
  expect(await saved(page)).toEqual(moved)
  await page.reload()
  await expect(card(page, STEP)).toBeVisible()
  await press(card(page, PARENT), phone)
  await expect(panel.getByRole('checkbox', { name: STEP })).toHaveCount(0)
}

export async function deletedParent(page: Page, phone: boolean) {
  await page.clock.install()
  const panel = await prepare(page, phone)
  await promote(panel, phone)
  const action = toast(page, 'Now its own task').getByRole('button', { name: 'Undo' })
  await expect(action).toBeVisible()
  await press(panel.getByRole('button', { name: 'Delete task' }), phone)
  await expect(card(page, PARENT)).toHaveCount(0)
  await expect(card(page, STEP)).toBeVisible()
  // The older promotion's Undo must not delete the only surviving copy.
  // Keyboard can reach the older action even when the toast stack is collapsed.
  await action.focus()
  await action.press('Enter')
  await expect(page.getByText('Couldn’t undo that')).toBeVisible()
  await expect(card(page, STEP)).toBeVisible()
  await page.clock.fastForward(7000)
  await expect.poll(() => saved(page)).toEqual({ parent: null, copies: 1 })
}

export async function normalRestore(page: Page, phone: boolean) {
  await page.clock.install()
  const panel = await prepare(page, phone)
  const before = await saved(page)
  await promote(panel, phone)
  const action = toast(page, 'Now its own task').getByRole('button', { name: 'Undo' })
  await expect(action).toBeVisible()
  await press(panel.getByRole('button', { name: 'Close', exact: true }), phone)
  await press(action, phone)
  await expect(card(page, STEP)).toHaveCount(0)
  await press(card(page, PARENT), phone)
  await expect(panel.getByRole('checkbox', { name: STEP })).toHaveCount(1)
  await expect(panel.getByRole('checkbox').nth(1)).toHaveAccessibleName(STEP)
  expect((await saved(page)).parent).toEqual(before.parent)
  await page.clock.fastForward(7000)
  await page.reload()
  await expect(card(page, STEP)).toHaveCount(0)
  await expect(card(page, PARENT)).toBeVisible()
  expect(await saved(page)).toEqual(before)
}

export async function staleParent(page: Page, phone: boolean) {
  const panel = await prepare(page, phone)
  await promote(panel, phone)
  const action = toast(page, 'Now its own task').getByRole('button', { name: 'Undo' })
  await expect(action).toBeVisible()
  await press(panel.getByRole('button', { name: 'Close', exact: true }), phone)
  // A new stored edit before the current tab receives its change notification.
  await page.evaluate(parent => {
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    state.tasks.find((t: { title: string }) => t.title === parent).description = '- [ ] Other tab edit'
    localStorage.setItem('stride-demo', JSON.stringify(state))
  }, PARENT)
  await press(action, phone)
  await expect(page.getByText('Couldn’t restore the step; task kept')).toBeVisible()
  await expect(card(page, STEP)).toBeVisible()
  expect(await saved(page)).toEqual({ parent: '- [ ] Other tab edit', copies: 1 })
  await page.reload()
  await expect(card(page, STEP)).toBeVisible()
  await press(card(page, PARENT), phone)
  await expect(panel.getByRole('checkbox', { name: 'Other tab edit' })).toBeVisible()
  await expect(panel.getByRole('checkbox', { name: STEP })).toHaveCount(0)
}
