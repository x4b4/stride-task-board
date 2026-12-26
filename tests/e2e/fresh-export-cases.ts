import { readFile } from 'node:fs/promises'
import type { Locator, Page } from '@playwright/test'
import { card, expect } from './helpers'

const A = 'FreshExport first'
const B = 'FreshExport second'
const PRIVATE = 'Confidential external task'
const privateId = 'fresh-private-id'

export async function freshExport(board: Page, phone: boolean) {
  if (phone) await board.setViewportSize({ width: 320, height: 720 })
  await board.evaluate(({ a, b, secret, privateId }) => {
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    const base = { ...state.tasks[0], status: 'todo', priority: 'normal', assignee_ids: [], label_ids: [], description: null }
    state.tasks.push(
      { ...base, id: 'fresh-a', title: a, due_date: '2030-05-04', position: 1 },
      { ...base, id: 'fresh-b', title: b, status: 'in_progress', due_date: '2030-05-11', position: 2, description: `Waiting on #fresh-a, #${privateId}` },
      { ...base, id: privateId, title: secret, due_date: '2030-05-01', position: 3 },
    )
    localStorage.setItem('stride-demo', JSON.stringify(state))
  }, { a: A, b: B, secret: PRIVATE, privateId })
  await board.reload()
  await expect(card(board, A)).toBeVisible()
  const act = async (target: Locator) => {
    await target.scrollIntoViewIfNeeded()
    if (phone) await target.tap()
    else await target.press('Enter')
  }
  const save = async (button: Locator, undoImmediately = false) => {
    await button.scrollIntoViewIfNeeded()
    const [download] = await Promise.all([board.waitForEvent('download'), undoImmediately
      // Reproduce the fast action before a React render can catch up. Both real handlers
      // run in one browser event loop turn, with no application/test hooks into the cache.
      ? button.evaluate((el: HTMLElement) => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true }))
        el.click()
      }) : act(button)])
    return readFile((await download.path())!, 'utf8')
  }
  const persisted = (id: string, field: string) => board.evaluate(({ id, field }) => JSON.parse(localStorage.getItem('stride-demo')!).tasks.find((t: { id: string }) => t.id === id)?.[field], { id, field })
  const search = board.getByRole('combobox', { name: 'Search tasks' }).filter({ visible: true })
  await search.fill('FreshExport')
  await expect(board.getByText(/^2 matches/)).toBeVisible()
  await act(board.getByRole('button', { name: 'List view' }))
  const bar = board.getByRole('group', { name: 'Selected tasks' })
  const startSelecting = async () => {
    if (!await bar.isVisible()) await act(board.getByRole('button', { name: 'Select', exact: true }))
  }
  const selectBoth = async () => {
    await startSelecting()
    const all = bar.getByRole('checkbox', { name: 'Select all' })
    if (!await all.isChecked()) {
      if (phone) await all.tap()
      else await all.press('Space')
    }
    await expect(bar.getByText('2 selected')).toBeVisible()
  }
  await selectBoth()
  const csvButton = bar.getByRole('button', { name: 'Export CSV', exact: true })
  const shift = async () => {
    await act(bar.getByRole('button', { name: 'Due date' }))
    await act(bar.getByRole('group', { name: 'Shift open due dates' }).getByRole('button', { name: '1 week later', exact: true }))
    await expect.poll(() => persisted('fresh-a', 'due_date')).toBe('2030-05-11')
  }
  await shift()
  const shifted = await save(csvButton)
  expect(shifted).toContain(`"${A}","To Do","Normal","2030-05-11"`)
  const undone = await save(csvButton, true)
  expect(undone).toContain(`"${A}","To Do","Normal","2030-05-04"`)
  expect(undone).toContain(`"${B}","In Progress","Normal","2030-05-11"`)
  expect(undone).toContain(`Waiting on ${A}; 1 task outside export`)
  expect(undone).not.toContain(PRIVATE)
  expect(undone).not.toContain(privateId)
  await expect.poll(() => persisted('fresh-a', 'due_date')).toBe('2030-05-04')
  await shift()
  await act(board.getByRole('button', { name: 'Calendar view' }))
  const calendar = board.getByRole('button', { name: 'Export', exact: true })
  const ics = (await save(calendar, true)).replaceAll('\r\n ', '')
  expect(ics).toContain('DTSTART;VALUE=DATE:20300504\r\nSUMMARY:' + A)
  expect(ics).toContain('DTSTART;VALUE=DATE:20300511\r\nSUMMARY:' + B)
  expect(ics).toContain('Waiting on ' + A + '\\; 1 task outside export')
  expect(ics).not.toContain(PRIVATE)
  expect(ics).not.toContain(privateId)
  await expect.poll(() => persisted('fresh-a', 'due_date')).toBe('2030-05-04')

  // Undo makes A stop matching the active status filter while B remains explicitly selected.
  await act(board.getByRole('button', { name: 'List view' }))
  await startSelecting()
  const a = board.getByRole('checkbox', { name: A, exact: true })
  if (phone) await board.getByText(A, { exact: true }).tap() // The label makes the whole row a touch target.
  else await a.press('Space')
  await expect(bar.getByText('1 selected')).toBeVisible()
  await act(bar.getByRole('button', { name: 'Status', exact: true }))
  await act(bar.getByRole('button', { name: 'In Progress', exact: true }))
  await expect.poll(() => persisted('fresh-a', 'status')).toBe('in_progress')
  const filter = board.getByRole('button', { name: /^Filter/ })
  await act(filter)
  const status = board.getByRole('checkbox', { name: 'In Progress', exact: true })
  if (phone) await status.tap()
  else await status.press('Space')
  await expect(status).toBeChecked()
  await board.keyboard.press('Escape')
  await selectBoth()
  const narrowed = await save(csvButton, true)
  expect(narrowed).toContain(`"${B}","In Progress","Normal","2030-05-11"`)
  expect(narrowed).toContain('Waiting on 2 tasks outside export')
  expect(narrowed).not.toContain(A)
  expect(narrowed).not.toContain(PRIVATE)
  expect(narrowed).not.toContain(privateId)
  await expect.poll(() => persisted('fresh-a', 'status')).toBe('todo')
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
}
