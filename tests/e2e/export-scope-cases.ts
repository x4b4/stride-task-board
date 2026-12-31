import { readFile } from 'node:fs/promises'
import type { Locator, Page } from '@playwright/test'
import { expect, card } from './helpers'

const hiddenTitle = 'Confidential acquisition'
const hiddenId = 'outside-private-id'
const visibleTitle = 'PublicScope visible, budget; review'
const title = 'PublicScope main'
const undatedTitle = 'PublicScope undated'
const doneTitle = 'PublicScope finished'

export async function exportScope(board: Page, phone: boolean) {
  if (phone) await board.setViewportSize({ width: 320, height: 720 })
  await expect.poll(() => board.evaluate(() => localStorage.getItem('stride-demo'))).not.toBeNull()
  await board.evaluate(({ hiddenTitle, hiddenId, visibleTitle, title, undatedTitle, doneTitle }) => {
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    const base = { ...state.tasks[0], status: 'todo', due_date: '2027-01-11', assignee_ids: [], label_ids: [], comment_count: 0, description: null }
    state.tasks.push(
      { ...base, id: 'scope-main-id', title, description: 'Notes\n- [ ] Step\nWaiting on #scope-visible-id, #' + hiddenId + ', #scope-undated-id\nWaiting on #' + hiddenId + ', #scope-done-id, #deleted-id' },
      { ...base, id: 'scope-visible-id', title: visibleTitle, description: 'Takes 2h\nSpent 45m' },
      { ...base, id: hiddenId, title: hiddenTitle },
      { ...base, id: 'scope-undated-id', title: undatedTitle, due_date: null },
      { ...base, id: 'scope-done-id', title: doneTitle, status: 'done', description: 'Spent 1h 15m' },
    )
    localStorage.setItem('stride-demo', JSON.stringify(state))
  }, { hiddenTitle, hiddenId, visibleTitle, title, undatedTitle, doneTitle })
  await board.reload()
  await expect(card(board, title)).toBeVisible()
  const original = await board.evaluate(() => localStorage.getItem('stride-demo'))
  const act = async (button: Locator) => {
    await button.scrollIntoViewIfNeeded()
    if (phone) await button.tap()
    else await button.press('Enter')
  }
  const save = async (button: Locator, extension: 'csv' | 'ics') => {
    const [download] = await Promise.all([board.waitForEvent('download'), act(button)])
    expect(download.suggestedFilename()).toMatch(new RegExp('\\.' + extension + '$'))
    const file = await download.path()
    expect(file).not.toBeNull()
    return readFile(file!, 'utf8')
  }
  const csv = async () => {
    if (phone) await act(board.getByRole('button', { name: 'Open menu' }))
    await act(board.getByRole('button', { name: 'Board options' }).filter({ visible: true }))
    const result = await save(board.getByRole('button', { name: 'Export tasks (CSV)' }), 'csv')
    if (phone) {
      // Close the sidebar before editing the search, if it is still open.
      const close = board.getByRole('button', { name: 'Close menu' })
      if (await close.isVisible()) await act(close)
      else await board.keyboard.press('Escape')
    }
    return result
  }
  const search = board.getByRole('combobox', { name: 'Search tasks' }).filter({ visible: true })
  const fullCsv = await csv()
  expect(fullCsv).toContain('Waiting on ' + visibleTitle + '; ' + hiddenTitle + '; ' + undatedTitle + '; ' + doneTitle)
  expect(fullCsv).not.toContain(hiddenId)
  expect(fullCsv).not.toContain('#deleted-id')

  await search.fill('PublicScope')
  await expect(card(board, hiddenTitle)).toHaveCount(0)
  await expect(board.getByText(/^4 matches/)).toBeVisible()
  const scopedCsv = await csv()
  expect(scopedCsv).toContain('Notes\n- [ ] Step\nWaiting on ' + visibleTitle + '; ' + undatedTitle + '; ' + doneTitle + '; 1 task outside export')
  expect(scopedCsv).not.toContain(hiddenTitle)
  expect(scopedCsv).not.toContain(hiddenId)
  expect(scopedCsv).not.toContain('#scope-visible-id')
  expect(scopedCsv).toContain('"Estimated minutes","Logged minutes"')
  expect(scopedCsv).toContain('Takes 2h\nSpent 45m","0","120","45"\r\n')
  expect(scopedCsv).toContain('Spent 1h 15m","0","","75"\r\n')

  await act(board.getByRole('button', { name: 'Calendar view' }))
  const exportCalendar = () => save(board.getByRole('button', { name: 'Export', exact: true }), 'ics')
  const unfold = (ics: string) => ics.replaceAll('\r\n ', '')
  const escapedVisible = visibleTitle.replaceAll(',', '\\,').replaceAll(';', '\\;')
  const scopedIcs = unfold(await exportCalendar())
  expect(scopedIcs.match(/BEGIN:VEVENT/g)).toHaveLength(2)
  expect(scopedIcs).toContain('SUMMARY:' + title)
  expect(scopedIcs).toContain('DESCRIPTION:Notes\\n- [ ] Step\\nWaiting on ' + escapedVisible + '\\; 3 tasks outside export')
  for (const outside of [hiddenTitle, undatedTitle, doneTitle, hiddenId, 'scope-undated-id', 'scope-done-id', '#scope-visible-id', '#deleted-id']) {
    expect(scopedIcs).not.toContain(outside)
  }

  await search.fill('')
  await expect(board.getByRole('combobox', { name: 'Search tasks' }).filter({ visible: true })).toHaveValue('')
  await expect(board.getByText(/^4 matches/)).toHaveCount(0)
  const fullIcs = unfold(await exportCalendar())
  expect(fullIcs).toContain('SUMMARY:' + hiddenTitle)
  expect(fullIcs).toContain('DESCRIPTION:Notes\\n- [ ] Step\\nWaiting on ' + escapedVisible + '\\; ' + hiddenTitle + '\\; 2 tasks outside export')
  expect(fullIcs).not.toContain(undatedTitle)
  expect(fullIcs).not.toContain(doneTitle)
  expect(await board.evaluate(() => localStorage.getItem('stride-demo'))).toBe(original)
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
}
