import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { card, expect } from './helpers'

/** Starting over and restoring a backup can both be taken back. */
export async function undoSwap(board: Page, phone = false) {
  const option = async (name: string) => {
    if (phone) await board.getByRole('button', { name: 'Open menu' }).click()
    await board.getByRole('button', { name: 'Board options' }).click()
    await board.getByRole('button', { name }).click()
  }
  const name = board.getByRole('heading', { level: 1 })
  const undo = board.getByRole('button', { name: 'Undo' })
  const mine = async () => {
    await expect(name).toHaveText('Launch plan')
    await expect(card(board, 'Mine')).toBeVisible()
    expect(await board.evaluate(() => localStorage.getItem('stride-column-limits:demo-guest'))).toContain('5')
  }
  await board.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    state.tasks[0].title = 'Mine'
    localStorage.setItem('stride-demo', JSON.stringify(state))
    localStorage.setItem('stride-board-name', 'Launch plan')
    localStorage.setItem('stride-column-limits:demo-guest', JSON.stringify({ todo: 5 }))
  })
  await board.reload()
  await mine()

  const startOver = async () => {
    await option('Start over')
    await expect(board.getByText('You can undo this until you change something.')).toBeVisible()
    await board.getByRole('dialog', { name: 'Start over?' }).getByRole('button', { name: 'Start over' }).click()
    await expect(name).toHaveText('Product Board')
    await expect(card(board, 'Mine')).toHaveCount(0)
    await expect(undo).toBeVisible()
  }
  await startOver()
  expect((await new AxeBuilder({ page: board }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations).toEqual([])
  await undo.click()
  await mine()
  await board.reload()
  await mine()

  // The shortcut does the same.
  if (!phone) {
    await startOver()
    await board.keyboard.press('ControlOrMeta+z')
    await expect(board.getByText('Your board is back')).toBeVisible()
    await mine()
  }

  // So does restoring a backup.
  const backup = await board.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    state.tasks[0].title = 'From the file'
    return JSON.stringify({ app: 'stride', ...state })
  })
  await board.getByLabel('Backup file').first().setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(backup) })
  await board.getByRole('button', { name: 'Replace', exact: true }).click()
  await expect(card(board, 'From the file')).toBeVisible()
  await undo.last().click()
  await mine()

  // Work on the new board is never thrown away.
  await startOver()
  await board.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    state.tasks[0].title = 'Started again'
    localStorage.setItem('stride-demo', JSON.stringify(state))
  })
  await undo.click()
  await expect(board.getByText('It has changed since.')).toBeVisible()
  await board.reload()
  await expect(card(board, 'Started again')).toBeVisible()
}

/** Renaming a newly reset or restored board must not let an old Undo discard it. */
export async function undoKeepsPreferences(board: Page, phone = false) {
  if (phone) await board.setViewportSize({ width: 320, height: 650 })
  const name = board.getByRole('heading', { level: 1 })
  const rename = async (next: string) => {
    const button = board.getByTitle('Rename board')
    if (phone) await button.tap()
    else await button.press('Enter')
    const input = board.getByRole('textbox', { name: 'Board name' })
    await input.fill(next)
    await input.press('Enter')
    await expect(name).toHaveText(next)
  }
  const undo = async () => {
    if (phone) await board.getByRole('button', { name: 'Undo' }).last().tap()
    else await board.keyboard.press('ControlOrMeta+z')
    await expect(board.getByText('It has changed since.')).toBeVisible()
  }

  await board.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    state.tasks[0].title = 'Mine'
    localStorage.setItem('stride-demo', JSON.stringify(state))
    localStorage.setItem('stride-board-name', 'Launch plan')
  })
  await board.reload()
  await expect(name).toHaveText('Launch plan')
  if (phone) await board.getByRole('button', { name: 'Open menu' }).tap()
  await board.getByRole('button', { name: 'Board options' }).click()
  await board.getByRole('button', { name: 'Start over' }).click()
  await board.getByRole('dialog', { name: 'Start over?' }).getByRole('button', { name: 'Start over' }).click()
  await expect(name).toHaveText('Product Board')
  await expect(card(board, 'Mine')).toHaveCount(0)
  await expect(board.getByRole('button', { name: 'Undo' })).toBeVisible()
  await rename('New launch')
  await undo()
  await expect(name).toHaveText('New launch')
  await expect(card(board, 'Mine')).toHaveCount(0)
  await board.reload()
  await expect(name).toHaveText('New launch')
  await expect(card(board, 'Mine')).toHaveCount(0)

  const backup = await board.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    state.tasks[0].title = 'From the file'
    return JSON.stringify({ app: 'stride', ...state })
  })
  await board.getByLabel('Backup file').first().setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(backup) })
  await board.getByRole('button', { name: 'Replace', exact: true }).click()
  await expect(card(board, 'From the file')).toBeVisible()
  await expect(board.getByRole('button', { name: 'Undo' })).toBeVisible()
  await rename('Backup plan')
  await undo()
  await expect(card(board, 'From the file')).toBeVisible()
  await board.reload()
  await expect(name).toHaveText('Backup plan')
  await expect(card(board, 'From the file')).toBeVisible()
  expect((await new AxeBuilder({ page: board }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations).toEqual([])
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
}
