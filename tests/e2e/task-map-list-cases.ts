import AxeBuilder from '@axe-core/playwright'
import type { Locator, Page } from '@playwright/test'
import { card, expect } from './helpers'

const flicker = 'Fix drag flicker in Safari'
const reorder = 'Let people reorder labels'
const digest = 'Weekly digest email InternationalProductCoordinationAccessibilityVerificationRegression'
const design = 'Design onboarding empty states'
const interview = 'Interview five people about weekly planning'

export async function taskMapList(board: Page, phone: boolean) {
  const choose = async (target: Locator) => {
    await target.scrollIntoViewIfNeeded()
    if (phone) await target.tap()
    else await target.press('Enter')
  }
  await board.evaluate(({ digest, flicker, reorder, design, interview }) => {
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    const task = (title: string) => state.tasks.find((t: { title: string }) => t.title === title)
    const f = task(flicker), r = task(reorder), d = task('Weekly digest email'), a = task(design), b = task(interview)
    d.title = digest
    d.description += `\n\nWaiting on #${f.id}, #${r.id}`
    // A waits on B separately, and D is due before R.
    a.description += `\n\nWaiting on #${b.id}`
    f.due_date = '2027-02-01'
    r.due_date = '2027-03-01'
    d.due_date = '2027-01-01'
    localStorage.setItem('stride-demo', JSON.stringify(state))
  }, { digest, flicker, reorder, design, interview })
  await board.reload()
  const before = await board.evaluate(() => localStorage.getItem('stride-demo'))
  await choose(card(board, reorder))
  const drawer = board.getByRole('dialog', { name: reorder })
  await choose(drawer.getByRole('button', { name: 'Map', exact: true }))
  const map = board.getByRole('dialog', { name: 'Task map' })
  const list = map.getByRole('button', { name: 'List view' })
  const row = (name: string) => map.getByRole('button', { name: new RegExp('^' + name) })
  await expect(list).toHaveAttribute('aria-pressed', 'false')
  await expect(map.getByRole('listitem')).toHaveCount(3)
  await expect(map.locator('[aria-current]')).toContainText(reorder)
  if (phone) {
    const scroller = map.locator('.overflow-auto')
    expect(await scroller.evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true) // default remains the graph
    await expect(row(reorder)).toBeInViewport({ ratio: 0.8 })
  }
  await choose(list)
  await expect(list).toHaveAttribute('aria-pressed', 'true')
  if (!phone) await expect(list).toBeFocused()
  await expect(map.getByRole('listitem')).toHaveCount(3)
  await expect(map.locator('[aria-current]')).toContainText(reorder)
  await expect(row(reorder)).toContainText('Waiting on ' + flicker)
  await expect(row(reorder)).toContainText('Holds up 1')
  await expect(row(flicker)).toContainText('Ready')
  await expect(row(flicker)).toContainText('Holds up 2')
  await expect(row(digest)).toContainText('Too early')
  // The graph reduces redundant lines, but the list tells every direct wait.
  await expect(row(digest)).toContainText(`Waiting on ${flicker}, ${reorder}`)
  await expect(map.getByText(design, { exact: true })).toHaveCount(0)
  await expect(map.getByRole('button', { name: 'Close' })).toBeInViewport({ ratio: 1 })
  expect(await map.evaluate(el => el.scrollWidth <= el.clientWidth && [...el.querySelectorAll('li button')].every(b => b.scrollWidth <= b.clientWidth))).toBe(true)
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  expect((await new AxeBuilder({ page: board }).include('[aria-modal=true]').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()).violations).toEqual([])
  await choose(list)
  await expect(list).toHaveAttribute('aria-pressed', 'false')
  await expect(map.locator('[aria-current]')).toContainText(reorder)
  await choose(list)
  await choose(row(flicker))
  await expect(map).toHaveCount(0)
  await expect(board.getByRole('dialog', { name: flicker })).toBeVisible()
  await board.keyboard.press('Escape')
  await expect(board.getByRole('dialog')).toHaveCount(0)
  expect(await board.evaluate(() => localStorage.getItem('stride-demo'))).toBe(before)

  // A global map has separate chains. In a circular wait, no loop member is Ready.
  await board.evaluate(({ flicker, reorder }) => {
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    const f = state.tasks.find((t: {title:string}) => t.title === flicker)
    const r = state.tasks.find((t: {title:string}) => t.title === reorder)
    f.description += `\n\nWaiting on #${r.id}`
    localStorage.setItem('stride-demo', JSON.stringify(state))
  }, { flicker, reorder })
  await board.reload()
  if (phone) await board.getByRole('button', { name: 'Open menu' }).tap()
  await choose(board.getByRole('button', { name: 'Board options' }))
  await choose(board.getByRole('button', { name: 'Task map' }))
  await expect(list).toHaveAttribute('aria-pressed', 'false')
  await choose(list)
  await expect(map.getByRole('list')).toHaveCount(2)
  await expect(map.getByRole('listitem')).toHaveCount(5)
  await expect(row(flicker)).toContainText('Loop')
  await expect(row(reorder)).toContainText('Loop')
  await expect(row(flicker)).toContainText('Waiting on ' + reorder)
  await expect(row(reorder)).toContainText('Waiting on ' + flicker)
  await expect(row(flicker)).not.toContainText('Ready')
  await expect(row(reorder)).not.toContainText('Ready')
  await expect(row(interview)).toContainText('Ready')
  expect(await map.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  await board.keyboard.press('Escape')
  await expect(map).toHaveCount(0)
}
