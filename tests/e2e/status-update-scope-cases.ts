import type { Locator, Page } from '@playwright/test'
import { expect } from './helpers'

const act = (board: Page, button: Locator) => board.viewportSize()!.width <= 320 ? button.tap() : button.click()

export async function start(board: Page) {
  if (board.viewportSize()!.width <= 320) {
    await act(board, board.getByRole('button', { name: 'Open menu' }))
    await act(board, board.getByRole('button', { name: 'Board options' }))
    await act(board, board.getByRole('button', { name: 'Write a status update' }))
  } else {
    await board.keyboard.press('ControlOrMeta+k')
    const search = board.getByRole('combobox', { name: 'Search tasks and actions' })
    await search.fill('status update')
    await search.press('Enter')
  }
  return board.getByRole('dialog', { name: 'Status update' })
}

export async function scopedCopy(board: Page, mixed = false) {
  if (mixed) {
    // The disposable test browser's synthetic demo: one blocker also matches the selection.
    await board.evaluate(() => {
      const state = JSON.parse(localStorage.getItem('stride-demo')!)
      const held = state.tasks.find((t: { title: string }) => t.title === 'Let people reorder labels')
      const inside = state.tasks.find((t: { title: string }) => t.title === 'Design onboarding empty states')
      const outside = state.tasks.find((t: { title: string }) => t.title === 'Fix drag flicker in Safari')
      inside.title = 'Review reorder labels'
      held.description = `Waiting on #${inside.id}, #${outside.id}`
      localStorage.setItem('stride-demo', JSON.stringify(state))
    })
    await board.reload()
  }
  await board.getByLabel('Search tasks').filter({ visible: true }).fill('reorder labels')
  const dialog = await start(board)
  await expect(dialog.getByText('Matching tasks only')).toBeVisible()
  const expected = mixed
    ? 'Waiting\n- Let people reorder labels (on “Review reorder labels” and 1 task outside selection)'
    : 'Waiting\n- Let people reorder labels (on 1 task outside selection)'
  await expect(dialog.getByLabel('Update text')).toHaveValue(expected)
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  // Capture the exact argument sent to the clipboard, without touching a real user's clipboard.
  await board.evaluate(() => {
    const saved: string[] = []
    Object.defineProperty(window, '__scopeCopies', { value: saved })
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      writeText: async (value: string) => { saved.push(value) },
    } })
  })
  const copy = dialog.getByRole('button', { name: 'Copy', exact: true })
  if (board.viewportSize()!.width <= 320) await copy.tap()
  else await copy.press('Enter')
  await expect(dialog.getByRole('button', { name: 'Copied' })).toBeVisible()
  expect(await board.evaluate(() => (window as unknown as { __scopeCopies: string[] }).__scopeCopies)).toEqual([expected])
  await board.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
}
