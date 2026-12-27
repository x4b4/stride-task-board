import type { Browser, Page } from '@playwright/test'
import { card, expect } from './helpers'

const title = 'Fixture: dependency syntax'
const literal = 'Waiting on #literal-example\nSpent 2h\nRepeats every week\n- [ ] literal step'
const code = '```text\n' + literal + '\n```'
const expected = 'Example\n\n' + code + '\n\nTakes 30m'

export async function codeShare(board: Page, browser: Browser, phone: boolean, colorScheme: 'light' | 'dark') {
  if (phone) await board.setViewportSize({ width: 320, height: 700 })
  await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
  const { description, blocker } = await board.evaluate(({ title, expected }) => {
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    const task = state.tasks.find((t: { title: string }) => t.title === 'Design onboarding empty states')
    const blocker = state.tasks.find((t: { title: string }) => t.title === 'Let people reorder labels').id
    task.title = title
    task.description = expected + '\n\nSpent 5m\n\nWaiting on #' + blocker
    localStorage.setItem('stride-demo', JSON.stringify(state))
    return { description: task.description, blocker }
  }, { title, expected })
  await board.reload()
  const search = board.getByRole('combobox', { name: 'Search tasks', exact: true }).filter({ visible: true })
  await search.fill(blocker)
  await expect(card(board, title)).toHaveCount(0)
  await search.fill('literal-example')
  await expect(card(board, title)).toBeVisible()

  // Use the same visible selection/Share workflow as a visitor.
  await board.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { value: undefined }) })
  if (phone) {
    await board.getByRole('button', { name: 'List view' }).tap()
    await board.getByRole('button', { name: 'Select', exact: true }).tap()
    await board.getByText(title, { exact: true }).tap()
    await board.getByRole('button', { name: 'Share' }).tap()
  } else {
    await card(board, title).press('x')
    await board.getByRole('button', { name: 'Share' }).press('Enter')
  }
  const linkBox = board.getByRole('dialog', { name: 'Share link' }).getByRole('textbox', { name: 'Share link' })
  await expect(linkBox).toBeVisible()
  const link = await linkBox.inputValue()
  expect(new URL(link).hash).toMatch(/^#add=[\w-]+$/)
  expect(await board.evaluate(title => JSON.parse(localStorage.getItem('stride-demo')!).tasks.find((t: { title: string }) => t.title === title).description, title)).toBe(description)

  const context = await browser.newContext({
    viewport: phone ? { width: 320, height: 700 } : { width: 1440, height: 860 },
    isMobile: phone, hasTouch: phone, colorScheme, reducedMotion: 'reduce',
  })
  try {
    const theirs = await context.newPage()
    const errors: string[] = []
    theirs.on('pageerror', e => errors.push(e.message))
    await theirs.goto(link)
    const preview = theirs.getByRole('dialog', { name: 'Shared with you' })
    await expect(preview.getByRole('listitem').first()).toContainText(title)
    const add = preview.getByRole('button', { name: 'Add 1 task' })
    if (phone) await add.tap()
    else await add.press('Enter')
    await expect(preview).toBeHidden()
    await expect.poll(() => theirs.evaluate(title => JSON.parse(localStorage.getItem('stride-demo')!).tasks.find((t: { title: string }) => t.title === title)?.description, title)).toBe(expected)
    const copy = card(theirs, title)
    if (phone) await copy.tap()
    else await copy.press('Enter')
    const drawer = theirs.getByRole('dialog', { name: 'Task: ' + title })
    await expect(drawer.locator('pre')).toHaveText(literal)
    await expect(drawer.getByRole('button', { name: 'Waiting on: Nothing' })).toBeVisible()
    await expect(drawer.getByRole('button', { name: 'Repeat: Never' })).toBeVisible()
    expect(await theirs.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    expect(errors).toEqual([])
  } finally {
    await context.close()
  }
}
