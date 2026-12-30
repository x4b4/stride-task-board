import AxeBuilder from '@axe-core/playwright'
import type { Locator, Page } from '@playwright/test'
import { expect } from './helpers'

const TARGET = '2026-10-23'
const TITLE = 'Design onboarding empty states'

export async function calendarExactDate(board: Page, phone: boolean) {
  await board.clock.setFixedTime(new Date(2026, 5, 10, 12))
  await board.evaluate(({ TARGET, TITLE }) => {
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    state.tasks.find((task: { title: string }) => task.title === TITLE).due_date = TARGET
    localStorage.setItem('stride-demo', JSON.stringify(state))
  }, { TARGET, TITLE })
  await board.reload()
  const before = await board.evaluate(() => localStorage.getItem('stride-demo'))
  const act = async (locator: Locator) => {
    if (phone) await locator.tap()
    else await locator.press('Enter')
  }
  await act(board.getByRole('button', { name: 'Calendar view' }))
  const trigger = board.locator('button[title="Choose month"]')
  const chooser = board.getByRole('group', { name: 'Choose month' })
  const date = chooser.getByLabel('Jump to date')
  const go = chooser.getByRole('button', { name: 'Go', exact: true })
  const span = (name: string) => board.getByRole('group', { name: 'Calendar shows' }).getByRole('button', { name, exact: true })
  const shown = (iso: string) => board.locator(`[data-calendar-date="${iso}"]`).filter({ visible: true }).first()
  const search = board.getByLabel('Search tasks').filter({ visible: true })
  await search.fill('onboarding empty states')

  const open = async () => {
    await act(trigger)
    await expect(chooser).toBeVisible()
    await expect(date).toHaveAttribute('min', '0001-01-01')
    await expect(date).toHaveAttribute('max', '9999-12-31')
    if (!phone) await expect(chooser.getByRole('button', { name: 'Previous year' })).toBeFocused()
  }
  const choose = async (iso: string) => {
    await open()
    await date.fill(iso)
    await expect(go).toBeEnabled()
    await act(go)
    await expect(chooser).toHaveCount(0)
  }
  await open()
  // Empty and out-of-range input mustn't navigate or alter the chosen month.
  await date.fill('')
  await expect(go).toBeDisabled()
  await date.fill('10000-01-01')
  await expect(go).toBeDisabled()
  await expect(date).toHaveAttribute('aria-invalid', 'true')
  await expect(chooser.getByText('Choose a valid date.')).toBeVisible()
  await date.fill(TARGET)
  await expect(go).toBeEnabled()
  await expect(trigger).toHaveText('June 2026')
  const fit = await chooser.evaluate(el => {
    const box = el.getBoundingClientRect()
    return box.left >= 0 && box.right <= innerWidth + 1 && el.scrollWidth <= el.clientWidth
  })
  expect(fit).toBe(true)
  if (phone) {
    expect((await date.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    expect((await go.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  }
  expect((await new AxeBuilder({ page: board }).include('[aria-label="Choose month"]').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()).violations).toEqual([])
  await act(go)
  await expect(trigger).toHaveText('October 2026')
  await expect(span('Month')).toHaveAttribute('aria-pressed', 'true')
  await expect(shown(TARGET)).toBeFocused()
  await expect(shown(TARGET)).toBeInViewport()
  await expect(board.getByText(TITLE, { exact: true }).filter({ visible: true })).toBeVisible()
  await expect(search).toHaveValue('onboarding empty states')

  await act(span('Week'))
  await choose(TARGET)
  await expect(trigger).toHaveText('October 18 – 24, 2026')
  await expect(span('Week')).toHaveAttribute('aria-pressed', 'true')
  await expect(shown(TARGET)).toBeFocused()
  await expect(shown(TARGET)).toBeInViewport()
  // Leap day in a distant year is reached directly even when no tasks match.
  await choose('2028-02-29')
  await expect(trigger).toHaveText('Feb 27 – Mar 4, 2028')
  await expect(shown('2028-02-29')).toBeFocused()
  await expect(shown('2028-02-29')).toBeInViewport()
  await expect(search).toHaveValue('onboarding empty states')

  await act(span('People'))
  await choose(TARGET)
  await expect(trigger).toHaveText('October 18 – 24, 2026')
  await expect(span('People')).toHaveAttribute('aria-pressed', 'true')
  await expect(shown(TARGET)).toBeFocused()
  await expect(shown(TARGET)).toBeInViewport()
  // On the phone, a compact People list omits days with no matching work.
  await choose('2028-02-29')
  await expect(trigger).toHaveText('Feb 27 – Mar 4, 2028')
  if (phone) {
    await expect(shown('2028-02-29')).toHaveCount(0)
    await expect(trigger).toBeFocused()
  } else await expect(shown('2028-02-29')).toBeFocused()
  await act(span('Week'))
  await expect(shown('2028-02-29')).not.toBeFocused() // no old request on a new view

  await open()
  await date.fill('2027-05-15')
  await board.keyboard.press('Escape')
  await expect(chooser).toHaveCount(0)
  await expect(trigger).toBeFocused()
  await expect(trigger).toHaveText('Feb 27 – Mar 4, 2028')
  await expect(search).toHaveValue('onboarding empty states')
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  expect(await board.evaluate(() => localStorage.getItem('stride-demo'))).toBe(before)
}
