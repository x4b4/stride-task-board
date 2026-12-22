import { test as base, expect, type Page } from '@playwright/test'

/** Opens the board and fails the test on any page error, console error or request to another site. */
export const test = base.extend<{ board: Page }>({
  board: async ({ page, baseURL }, run) => {
    const problems: string[] = []
    page.on('pageerror', (e) => problems.push(e.message))
    page.on('console', (m) => m.type() === 'error' && problems.push(m.text()))
    page.on('request', (r) => {
      if (/^https?:/.test(r.url()) && !r.url().startsWith(baseURL!)) problems.push(`External request: ${r.url()}`)
    })
    await page.goto('/')
    await expect(page.getByText('Weekly digest email')).toBeVisible()
    await run(page)
    expect(problems).toEqual([])
  },
})
export { expect }

export const column = (page: Page, name: string) => page.getByLabel(`${name} column`, { exact: true })
export const card = (page: Page, title: string) => page.getByRole('group', { name: `${title}. Press Enter` })
export const undo = (page: Page) => page.getByRole('button', { name: 'Undo' }).first().click()
