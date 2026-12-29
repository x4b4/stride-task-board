import AxeBuilder from '@axe-core/playwright'
import type { Locator, Page } from '@playwright/test'
import { card, expect } from './helpers'

export async function catchUpExactDate(board: Page, phone: boolean) {
  const dates = await board.evaluate(() => {
    const day = (offset: number) => {
      const date = new Date()
      date.setDate(date.getDate() + offset)
      return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
    }
    const dates = { first: day(-9), second: day(-5), third: day(-2), yesterday: day(-1), today: day(0), tomorrow: day(1), exact: day(4), draft: day(9) }
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    state.tasks.find((t: { title: string }) => t.title === 'Weekly digest email').due_date = dates.first
    state.tasks.find((t: { title: string }) => t.title === 'Let people reorder labels').due_date = dates.second
    state.tasks.find((t: { title: string }) => t.title === 'Fix drag flicker in Safari').due_date = dates.third
    localStorage.setItem('stride-demo', JSON.stringify(state))
    return dates
  })
  await board.reload()
  await expect(card(board, 'Weekly digest email')).toBeVisible()

  const act = async (locator: Locator) => {
    if (phone) await locator.tap()
    else await locator.press('Enter')
  }
  const persisted = () => board.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    const due = (title: string) => state.tasks.find((t: { title: string }) => t.title === title).due_date
    return [due('Weekly digest email'), due('Let people reorder labels'), due('Fix drag flicker in Safari')]
  })
  await act(board.getByRole('button', { name: 'Catch up' }))
  const dialog = board.getByRole('dialog', { name: 'Catch up' })
  const active = (title: string) => expect(dialog.getByTitle('Open the task')).toHaveText(title)
  const pick = dialog.getByRole('button', { name: 'Pick a date' })
  const date = dialog.getByLabel('Due date', { exact: true })
  const set = dialog.getByRole('button', { name: 'Set date', exact: true })
  const today = dialog.getByRole('button', { name: 'Today', exact: true })
  await active('Weekly digest email')
  await expect(dialog.getByText('3 left')).toBeVisible()
  await expect(pick).toHaveAttribute('aria-expanded', 'false')
  await expect(date).toHaveCount(0)

  await act(pick)
  await expect(pick).toHaveAttribute('aria-expanded', 'true')
  await expect(date).toHaveAttribute('min', dates.today)
  await expect(date).toHaveValue('')
  await expect(set).toBeDisabled()
  if (!phone) {
    await expect(date).toBeFocused()
    // Date typing cannot trigger the modal's number-key actions.
    await date.press('5')
    await date.press('6')
    await active('Weekly digest email')
    await expect.poll(persisted).toEqual([dates.first, dates.second, dates.third])
  }
  await date.fill(dates.yesterday)
  await expect(set).toBeDisabled()
  await expect(date).toHaveAttribute('aria-invalid', 'true')
  await expect(dialog.getByText('Choose today or later.')).toBeVisible()
  await date.fill(dates.exact)
  await expect(set).toBeEnabled()
  await expect(dialog.getByText('Choose today or later.')).toHaveCount(0)
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  expect((await new AxeBuilder({ page: board }).include('[aria-label="Catch up"]').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()).violations).toEqual([])

  await act(set)
  await active('Let people reorder labels')
  await expect(pick).toHaveAttribute('aria-expanded', 'false')
  await expect(date).toHaveCount(0)
  if (!phone) await expect(today).toBeFocused()
  await expect.poll(persisted).toEqual([dates.exact, dates.second, dates.third])

  // Another task has a fresh date draft, and native Undo cannot undo the last task.
  await act(pick)
  await expect(date).toHaveValue('')
  await date.fill(dates.draft)
  if (!phone) {
    await date.press('ControlOrMeta+z')
    await active('Let people reorder labels')
    await expect.poll(persisted).toEqual([dates.exact, dates.second, dates.third])
  }
  await act(pick)
  await expect(date).toHaveCount(0)
  await expect.poll(persisted).toEqual([dates.exact, dates.second, dates.third])
  await act(dialog.getByRole('button', { name: 'Back', exact: true }))
  await active('Weekly digest email')
  await expect.poll(persisted).toEqual([dates.first, dates.second, dates.third])

  await act(pick)
  await expect(date).toHaveValue('')
  await date.fill(dates.exact)
  await act(set)
  await active('Let people reorder labels')
  if (phone) await act(dialog.getByRole('button', { name: 'Tomorrow', exact: true }))
  else await board.keyboard.press('2')
  await active('Fix drag flicker in Safari')
  await act(dialog.getByRole('button', { name: 'Skip', exact: true }))
  await expect(dialog.getByText('That’s all. 1 skipped.')).toBeVisible()
  await act(dialog.getByRole('button', { name: 'Back to the board' }))
  await expect(dialog).toHaveCount(0)
  await expect.poll(persisted).toEqual([dates.exact, dates.tomorrow, dates.third])
  await board.reload()
  await expect(card(board, 'Weekly digest email')).toBeVisible()
  await expect.poll(persisted).toEqual([dates.exact, dates.tomorrow, dates.third])
}
