import AxeBuilder from '@axe-core/playwright'
import type { Locator, Page } from '@playwright/test'
import { card, expect, savedFocusTimer } from './helpers'

export async function focusHideDone(board: Page, phone: boolean) {
  const title = 'Design onboarding empty states'
  // A long checklist, with three unfinished steps spread among completed work.
  const unfinished = [2, 7, 12]
  const text = Array.from({ length: 15 }, (_, i) => `- [${unfinished.includes(i) ? ' ' : 'x'}] Focus step ${i + 1}`).join('\n')
  await board.evaluate(({ title, text }) => {
    const saved = JSON.parse(localStorage.getItem('stride-demo')!)
    saved.tasks.find((task: { title: string }) => task.title === title).description = text
    localStorage.setItem('stride-demo', JSON.stringify(saved))
  }, { title, text })
  await board.reload()
  // Keep the countdown stable while checking the steps, even on a short screen.
  await board.clock.install()
  const act = async (locator: Locator, key = 'Enter') => {
    if (phone) await locator.tap()
    else await locator.press(key)
  }
  if (phone) {
    await board.getByText(title, { exact: true }).tap()
    await board.getByRole('button', { name: 'Focus on this task' }).tap()
  } else {
    await card(board, title).focus()
    await board.keyboard.press('f')
  }
  const dialog = board.getByRole('dialog', { name: `Focus: ${title}` })
  const checklist = dialog.getByRole('list', { name: 'Checklist' })
  const step = (i: number) => checklist.getByRole('checkbox', { name: `Focus step ${i + 1}`, exact: true })
  const hide = dialog.getByRole('button', { name: 'Hide done', exact: true })
  const show = dialog.getByRole('button', { name: 'Show done', exact: true })
  await expect(checklist.getByRole('checkbox')).toHaveCount(15)
  await expect(dialog.getByText('12 of 15 done', { exact: true })).toBeVisible()
  await act(dialog.getByRole('button', { name: 'Start', exact: true }))
  const running = await savedFocusTimer(board)
  expect(running.endsAt).not.toBeNull()

  await act(hide)
  await expect(checklist.getByRole('checkbox')).toHaveCount(3)
  await expect(step(0)).toHaveCount(0)
  await expect(step(2)).not.toBeChecked()
  await expect(step(7)).not.toBeChecked()
  await expect(step(12)).not.toBeChecked()
  if (!phone) await expect(show).toBeFocused()
  expect(await savedFocusTimer(board)).toEqual(running)

  // Complete the middle step: focus moves to the next remaining one.
  await act(step(7), 'Space')
  await expect(step(7)).toHaveCount(0)
  await expect(dialog.getByText('13 of 15 done', { exact: true })).toBeVisible()
  if (!phone) await expect(step(12)).toBeFocused()
  await act(step(12), 'Space')
  await expect(dialog.getByText('14 of 15 done', { exact: true })).toBeVisible()
  if (!phone) await expect(step(2)).toBeFocused()
  await act(step(2), 'Space')
  await expect(dialog.getByText('15 of 15 done', { exact: true })).toBeVisible()
  await expect(checklist.getByRole('checkbox')).toHaveCount(0)
  if (!phone) await expect(show).toBeFocused()
  expect(await savedFocusTimer(board)).toEqual(running)

  // Reveal the completed steps, without altering their stored data or the timer.
  await act(show)
  await expect(checklist.getByRole('checkbox')).toHaveCount(15)
  await expect(checklist.getByRole('checkbox', { checked: true })).toHaveCount(15)
  if (!phone) await expect(hide).toBeFocused()
  await act(step(7), 'Space')
  await expect(step(7)).not.toBeChecked()
  await expect(dialog.getByText('14 of 15 done', { exact: true })).toBeVisible()
  expect(await savedFocusTimer(board)).toEqual(running)
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  expect((await new AxeBuilder({ page: board }).include('[role=dialog]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()).violations).toEqual([])
  if (phone) expect((await hide.boundingBox())!.height).toBeGreaterThanOrEqual(44)

  // The persisted checklist still includes every completed and unfinished step.
  await expect.poll(() => board.evaluate((title) => {
    const store = JSON.parse(localStorage.getItem('stride-demo')!)
    const task = store.tasks.find((task: { title: string }) => task.title === title)
    return task.description.split('\n').filter((line: string) => /^- \[[ x]\] Focus step /.test(line))
  }, title)).toEqual(Array.from({ length: 15 }, (_, i) => `- [${i === 7 ? ' ' : 'x'}] Focus step ${i + 1}`))
}
