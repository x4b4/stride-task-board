import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { card, expect } from './helpers'

const dates = (board: Page) => board.evaluate(() => Object.fromEntries(
  JSON.parse(localStorage.getItem('stride-demo')!).tasks.filter((t: { title: string }) => /^(First|Second|Third)$/.test(t.title)).map((t: { title: string; due_date: string }) => [t.title, t.due_date.slice(-2)]),
))

/** Third waits on Second, which waits on First. Second is due too early. */
export async function dateOrder(board: Page) {
  await board.clock.setFixedTime(new Date(2026, 5, 10, 9))
  await board.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    const [third, , second, first] = state.tasks
    Object.assign(first, { title: 'First', due_date: '2026-06-18' })
    Object.assign(second, { title: 'Second', due_date: '2026-06-15', description: `Waiting on #${first.id}` })
    Object.assign(third, { title: 'Third', due_date: '2026-06-17', description: `Waiting on #${second.id}` })
    localStorage.setItem('stride-demo', JSON.stringify(state))
  })
  await board.reload()
  await expect(card(board, 'Second')).toContainText('Due too early')
  await expect(card(board, 'Third')).toContainText('Waiting')

  await card(board, 'Second').press('Enter')
  const second = board.getByRole('dialog', { name: 'Second' })
  await expect(second.getByText('Waits on “First”, due Jun 18')).toBeVisible()
  expect((await new AxeBuilder({ page: board }).include('[role="dialog"]').withTags(['wcag2a', 'wcag2aa']).analyze()).violations).toEqual([])
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await second.getByRole('button', { name: 'Move to Jun 18' }).click()
  await expect(board.getByText('2 tasks moved later')).toBeVisible()
  await expect.poll(() => dates(board)).toEqual({ First: '18', Second: '18', Third: '20' })
  await expect(second.getByRole('button', { name: /^Move/ })).toHaveCount(0)
  await board.getByRole('button', { name: 'Undo' }).first().click()
  await expect.poll(() => dates(board)).toEqual({ First: '18', Second: '15', Third: '17' })
  await board.keyboard.press('Escape')

  // From the other end: the task they wait on offers it too.
  await card(board, 'First').press('Enter')
  const first = board.getByRole('dialog', { name: 'First' })
  await expect(first.getByText('“Second” waits on this but is due sooner')).toBeVisible()
  await first.getByRole('button', { name: 'Move it later' }).press('Enter')
  await expect.poll(() => dates(board)).toEqual({ First: '18', Second: '18', Third: '18' })
}

/** Moving Second also puts Third after its other prerequisite, without changing unrelated tasks. */
export async function dateOrderMultiple(board: Page, phone: boolean) {
  await board.clock.setFixedTime(new Date(2026, 5, 10, 9))
  if (phone) await board.setViewportSize({ width: 320, height: 650 })
  await board.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    const [third, unrelated, second, first, other, fourth] = state.tasks
    Object.assign(first, { title: 'First', due_date: '2026-06-18' })
    Object.assign(other, { title: 'Other', due_date: '2026-06-24' })
    Object.assign(second, { title: 'Second', due_date: '2026-06-15', description: `Waiting on #${first.id}` })
    Object.assign(third, { title: 'Third', due_date: '2026-06-17', description: `Waiting on #${second.id}, #${other.id}` })
    Object.assign(fourth, { title: 'Fourth', due_date: '2026-06-23', description: `Waiting on #${third.id}` })
    Object.assign(unrelated, { title: 'Unrelated', due_date: '2026-06-02', description: `Waiting on #${other.id}` })
    localStorage.setItem('stride-demo', JSON.stringify(state))
  })
  const readDates = () => board.evaluate(() => Object.fromEntries(
    JSON.parse(localStorage.getItem('stride-demo')!).tasks.filter((t: { title: string }) => /^(First|Second|Third|Fourth|Other|Unrelated)$/.test(t.title)).map((t: { title: string; due_date: string }) => [t.title, t.due_date.slice(-2)]),
  ))
  const before = { First: '18', Second: '15', Third: '17', Fourth: '23', Other: '24', Unrelated: '02' }
  await board.reload()
  await expect(card(board, 'Second')).toContainText('Due too early')
  await expect(card(board, 'Third')).toContainText('Due too early')
  const secondCard = card(board, 'Second')
  if (phone) await secondCard.getByText('Second', { exact: true }).tap()
  else await secondCard.press('Enter')
  const second = board.getByRole('dialog', { name: 'Second' })
  const move = second.getByRole('button', { name: 'Move to Jun 18' })
  await expect(move).toBeVisible()
  expect((await new AxeBuilder({ page: board }).include('[role="dialog"]').withTags(['wcag2a', 'wcag2aa']).analyze()).violations).toEqual([])
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  if (phone) await move.tap()
  else await move.press('Enter')
  await expect(board.getByText('3 tasks moved later')).toBeVisible()
  await expect.poll(readDates).toEqual({ ...before, Second: '18', Third: '24', Fourth: '26' })
  if (phone) await second.getByRole('button', { name: 'Close', exact: true }).tap()
  else await board.keyboard.press('Escape')
  await expect(card(board, 'Third')).not.toContainText('Due too early')
  await expect(card(board, 'Fourth')).not.toContainText('Due too early')
  await expect(card(board, 'Unrelated')).toContainText('Due too early')
  const undo = board.getByRole('button', { name: 'Undo' }).first()
  if (phone) await undo.tap()
  else await undo.press('Enter')
  await expect.poll(readDates).toEqual(before)
}
