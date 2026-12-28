import type { Locator, Page } from '@playwright/test'
import { expect } from './helpers'

const key = 'stride-saved-filters:demo-guest'
const stored = (p: Page) => p.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '[]'), key)

export async function savedFilterSafety(board: Page, phone: boolean) {
  const act = (target: Locator) => phone ? target.tap() : target.press('Enter')
  const search = (p: Page) => p.getByLabel('Search tasks').filter({ visible: true })
  const filter = (p: Page) => p.getByRole('button', { name: /^Filter/ })
  const name = (p: Page) => p.getByLabel('Save current search and filters')
  const save = (p: Page) => p.getByRole('button', { name: 'Save', exact: true })
  const preset = (p: Page, value: string) => p.getByRole('button', { name: value, exact: true })
  const remove = (p: Page, value: string) => p.getByRole('button', { name: 'Remove saved filter: ' + value })

  await search(board).fill('Weekly')
  await act(filter(board))
  await name(board).fill('Keep')
  await act(save(board))
  await expect(preset(board, 'Keep')).toBeVisible()
  // Open a real second tab sharing these disposable demo preferences.
  const other = await board.context().newPage()
  const problems: string[] = []
  const origin = new URL(board.url()).origin
  other.on('pageerror', (error) => problems.push(error.message))
  other.on('console', (message) => { if (message.type() === 'error') problems.push(message.text()) })
  other.on('request', (request) => {
    if (/^https?:/.test(request.url()) && !request.url().startsWith(origin)) problems.push('External request: ' + request.url())
  })
  try {
    await other.goto(board.url())
    await search(other).fill('Design')
    await act(filter(other))
    await name(other).fill('Other tab')
    await act(save(other))
    await expect(preset(other, 'Other tab')).toBeVisible()

    // The open first tab must append, not overwrite the other tab's addition.
    await name(board).fill('First tab')
    await act(save(board))
    await expect(preset(board, 'Other tab')).toBeVisible()
    await expect(preset(board, 'First tab')).toBeVisible()
    expect((await stored(board)).map((p: { name: string }) => p.name)).toEqual(['Keep', 'Other tab', 'First tab'])

    // The old second form can't replace the new name, and its draft stays.
    await name(other).fill('first tab')
    await act(save(other))
    await expect(name(other)).toHaveValue('first tab')
    expect((await stored(other)).find((p: { name: string }) => p.name === 'First tab').filters.search).toBe('Weekly')

    // Replace the named preset in the second tab. A stale first-tab button must not apply it unnoticed.
    await other.evaluate((k) => {
      const list = JSON.parse(localStorage.getItem(k)!)
      list.find((p: { name: string }) => p.name === 'Other tab').filters.search = 'Interview'
      localStorage.setItem(k, JSON.stringify(list))
    }, key)
    await act(preset(board, 'Other tab'))
    await expect(search(board)).toHaveValue('Weekly')
    await expect(board.getByText('Saved filter unavailable', { exact: true })).toBeVisible()
    // A second explicit press uses the refreshed choice.
    await act(preset(board, 'Other tab'))
    await expect(search(board)).toHaveValue('Interview')

    // A stale remove must not delete an edited version of that same preset.
    await other.evaluate((k) => {
      const list = JSON.parse(localStorage.getItem(k)!)
      list.find((p: { name: string }) => p.name === 'Other tab').filters.search = 'Design'
      localStorage.setItem(k, JSON.stringify(list))
    }, key)
    await act(remove(board, 'Other tab'))
    await expect(preset(board, 'Other tab')).toBeVisible()
    expect((await stored(board)).find((p: { name: string }) => p.name === 'Other tab').filters.search).toBe('Design')

    // Refuse writes to this key only, as a blocked or full browser can do.
    await board.evaluate((k) => {
      const original = Storage.prototype.setItem
      Storage.prototype.setItem = function (key, value) {
        if (key === k) throw new Error('Storage full')
        original.call(this, key, value)
      }
      Object.assign(window, { restoreSavedFilterStorage: () => { Storage.prototype.setItem = original } })
    }, key)
    await name(board).fill('Retry me')
    await act(save(board))
    await expect(name(board)).toHaveValue('Retry me')
    await expect(preset(board, 'Retry me')).toHaveCount(0)
    await act(remove(board, 'Keep'))
    await expect(preset(board, 'Keep')).toBeVisible()
    await board.evaluate(() => (window as unknown as { restoreSavedFilterStorage: () => void }).restoreSavedFilterStorage())
    await act(save(board))
    await expect(preset(board, 'Retry me')).toBeVisible()
    await act(remove(board, 'Keep'))
    await expect(preset(board, 'Keep')).toHaveCount(0)
    expect((await stored(board)).map((p: { name: string }) => p.name)).toEqual(['Other tab', 'First tab', 'Retry me'])
    expect(problems).toEqual([])
  } finally {
    await other.close()
  }
}
