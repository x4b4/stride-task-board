import type { Locator, Page } from '@playwright/test'
import { card, expect } from './helpers'

const US = 'US-format appointment'
const DAY = 'Day-format appointment'
const UNCLEAR = 'Ambiguous appointment'
const ISO = 'ISO-format appointment'

export async function mixedImportDates(board: Page, phone: boolean) {
  if (phone) await board.setViewportSize({ width: 320, height: 720 })
  const act = async (target: Locator) => {
    await target.scrollIntoViewIfNeeded()
    if (phone) await target.tap()
    else await target.press('Enter')
  }
  const dialog = board.getByRole('dialog', { name: 'Add a list of tasks' })
  const open = async () => {
    if (phone) {
      const menu = board.getByRole('button', { name: 'Open menu' })
      if (await menu.isVisible()) await act(menu)
    }
    await act(board.getByRole('button', { name: 'Board options' }).filter({ visible: true }))
    await act(board.getByRole('button', { name: 'Add a list of tasks' }))
    await expect(dialog).toBeVisible()
  }
  const date = (title: string) => board.evaluate(title => JSON.parse(localStorage.getItem('stride-demo')!).tasks.find((task: { title: string }) => task.title === title)?.due_date, title)
  await open()
  const text = dialog.getByLabel('Your list')
  await text.fill(`Title\tDue\n${US}\t12/31/2027\n${DAY}\t25/04/2027\n${UNCLEAR}\t03/04/2027\n${ISO}\t2027-08-09`)
  await expect(dialog.getByRole('list', { name: `Added to “${US}”` })).toContainText('Due Dec 31')
  await expect(dialog.getByRole('list', { name: `Added to “${DAY}”` })).toContainText('Due Apr 25')
  await expect(dialog.getByRole('list', { name: `Added to “${UNCLEAR}”` })).toHaveCount(0)
  await expect(dialog.getByRole('status')).toContainText('03/04/2027')
  await expect(dialog.getByRole('status')).toContainText('Mixed dates: use YYYY-MM-DD.')
  // Fail the next two save operations after both unambiguous dates succeed.
  await board.evaluate(title => {
    const real = window.structuredClone
    window.structuredClone = (value, options) => {
      if (JSON.stringify(value).includes(JSON.stringify(title))) throw new Error('Offline')
      return real(value, options)
    }
    Object.assign(window, { goOnline: () => (window.structuredClone = real) })
  }, DAY)
  await act(dialog.getByRole('button', { name: 'Add 4 tasks' }))
  await expect(dialog.getByRole('alert')).toContainText('couldn’t be saved')
  await expect(text).toHaveValue(`Title\tDue\n${UNCLEAR}\t03/04/2027\n${ISO}\t2027-08-09`)
  await expect(dialog.getByRole('status')).toContainText('Mixed dates: use YYYY-MM-DD.')
  await expect(dialog.getByRole('list', { name: `Added to “${UNCLEAR}”` })).toHaveCount(0)
  expect(await date(US)).toBe('2027-12-31')
  expect(await date(DAY)).toBe('2027-04-25')
  await board.evaluate(() => (window as unknown as { goOnline: () => void }).goOnline())
  // Closing accidentally must not reinterpret an ambiguous date in the shortened retry list.
  await board.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await open()
  await expect(text).toHaveValue(`Title\tDue\n${UNCLEAR}\t03/04/2027\n${ISO}\t2027-08-09`)
  await expect(dialog.getByRole('status')).toContainText('Mixed dates: use YYYY-MM-DD.')
  await act(dialog.getByRole('button', { name: 'Add 2 tasks' }))
  await expect(dialog).toHaveCount(0)
  await expect.poll(() => date(UNCLEAR)).toBeNull()
  expect(await date(ISO)).toBe('2027-08-09')
  for (const title of [US, DAY, UNCLEAR, ISO]) await expect(card(board, title)).toHaveCount(1)
  await board.reload()
  await expect(card(board, US)).toBeVisible()
  expect(await date(DAY)).toBe('2027-04-25')
  expect(await date(UNCLEAR)).toBeNull()
  expect(await date(ISO)).toBe('2027-08-09')
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
}
