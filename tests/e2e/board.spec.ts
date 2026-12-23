import { readFile } from 'node:fs/promises'
import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { card, column, expect, test, undo } from './helpers'

test('quick add puts tasks on top; Escape discards', async ({ board }) => {
  await column(board, 'To Do').getByText('Quick add').click()
  await board.keyboard.type('Alpha')
  await board.keyboard.press('Enter')
  await expect(column(board, 'To Do').getByRole('group').first()).toContainText('Alpha')
  await board.keyboard.type('Never mind')
  await board.keyboard.press('Escape')
  await expect(card(board, 'Never mind')).toHaveCount(0)
})

test('quick add reads a date, label, person and priority', async ({ board }) => {
  const todo = column(board, 'To Do')
  await todo.getByText('Quick add').click()
  await board.keyboard.type('Call the printer #bug @mia !high tomorrow')
  await expect(todo.getByRole('list', { name: 'Added to the task' }).getByRole('listitem')).toContainText(['Due Tomorrow', 'Bug', 'Mia Lopez', 'High priority'])
  expect((await new AxeBuilder({ page: board }).analyze()).violations).toEqual([])
  await board.keyboard.press('Enter')
  const added = card(board, 'Call the printer')
  await expect(added).toContainText('Tomorrow')
  await expect(added).toContainText('Bug')
  await expect(added.getByLabel('Assigned to Mia Lopez')).toBeVisible()
  await expect(added.getByLabel('High priority')).toBeVisible()
})

test('quick add puts a word back in the title when asked', async ({ board }) => {
  const todo = column(board, 'To Do')
  await todo.getByText('Quick add').click()
  await board.keyboard.type('Finish Black Friday')
  await todo.getByRole('button', { name: 'Keep “Friday” in the title instead' }).click()
  await expect(todo.getByLabel('New task title')).toBeFocused()
  await board.keyboard.press('Enter')
  await expect(card(board, 'Finish Black Friday')).toBeVisible()
})

test('drag with the mouse', async ({ board }) => {
  const from = (await card(board, 'Let people reorder labels').boundingBox())!
  const to = (await card(board, 'Weekly digest email').boundingBox())!
  await board.mouse.move(from.x + 120, from.y + 20)
  await board.mouse.down()
  await board.mouse.move(from.x + 140, from.y + 30, { steps: 4 })
  await board.mouse.move(to.x + 120, to.y + 90, { steps: 12 })
  await board.mouse.up()
  await expect(column(board, 'In Review').getByText('Let people reorder labels')).toBeVisible()
  await expect(board.getByRole('dialog')).toHaveCount(0)
})

test('arrow keys move one column or one place at a time', async ({ board }) => {
  const live = board.locator('[id^=DndLiveRegion]')
  await card(board, 'Design onboarding empty states').focus()
  await board.keyboard.press('Space')
  await expect(live).toContainText('To Do, position 1 of 3')
  await board.keyboard.press('ArrowDown')
  await expect(live).toContainText('To Do, position 2 of 3')
  await board.keyboard.press('ArrowRight')
  await expect(live).toContainText('In Progress, position 2 of 3')
  await board.keyboard.press('Space')
  await expect(column(board, 'In Progress').getByText('Design onboarding empty states')).toBeVisible()
})

test('complete, then undo', async ({ board }) => {
  await board.getByLabel('Mark “Weekly digest email” as done').click()
  await expect(column(board, 'Done').getByText('Weekly digest email')).toBeVisible()
  await undo(board)
  await expect(column(board, 'In Review').getByText('Weekly digest email')).toBeVisible()
})

test('delete can be undone, and is permanent otherwise', async ({ board }) => {
  await card(board, 'Weekly digest email').click()
  await board.getByLabel('Delete task').click()
  await expect(card(board, 'Weekly digest email')).toHaveCount(0)
  await undo(board)
  await expect(card(board, 'Weekly digest email')).toBeVisible()
  await card(board, 'Weekly digest email').click()
  await board.getByLabel('Delete task').click()
  await board.reload()
  await expect(card(board, 'Design onboarding empty states')).toBeVisible()
  await expect(card(board, 'Weekly digest email')).toHaveCount(0)
})

test('edit a task: checklist, title, comment with a link', async ({ board }) => {
  await card(board, 'Design onboarding empty states').click()
  const panel = board.getByRole('dialog')
  await panel.getByText('Empty columns').click()
  await expect(panel.getByText('2 of 3')).toBeVisible()
  await panel.getByLabel('Task title').fill('Renamed')
  await panel.getByLabel('Task title').press('Enter')
  await expect(panel.getByText('renamed this to')).toBeVisible()
  await panel.getByLabel('Comment', { exact: true }).fill('See https://example.com/a.')
  await board.keyboard.press('ControlOrMeta+Enter')
  await expect(panel.getByRole('link', { name: 'https://example.com/a' })).toHaveAttribute('href', 'https://example.com/a')
})

test('unfinished writing survives closing', async ({ board }) => {
  await board.keyboard.press('c')
  await board.getByLabel('Task title').fill('Half an idea')
  await board.keyboard.press('Escape')
  await board.keyboard.press('c')
  await expect(board.getByLabel('Task title')).toHaveValue('Half an idea')
  await board.getByRole('button', { name: 'Cancel' }).click()
  await board.keyboard.press('c')
  await expect(board.getByLabel('Task title')).toHaveValue('')
  await board.keyboard.press('Escape')

  await card(board, 'Weekly digest email').click()
  await board.getByLabel('Comment', { exact: true }).fill('Half a thought')
  await board.getByLabel('Close', { exact: true }).click()
  await card(board, 'Weekly digest email').click()
  await expect(board.getByLabel('Comment', { exact: true })).toHaveValue('Half a thought')
})

test('rename the board, a person and a label', async ({ board }) => {
  const title = board.getByTitle('Rename board')
  expect(await title.evaluate((el) => el.scrollWidth <= el.clientWidth), 'name is not cut off').toBe(true)
  await title.click()
  await board.getByLabel('Board name').fill('Launch plan')
  await board.keyboard.press('Enter')
  await board.getByLabel('Edit Ava Chen').click()
  await board.getByLabel('Name', { exact: true }).fill('Ava Cole')
  await board.keyboard.press('Enter')
  await expect(board.getByTitle('Show only Ava Cole')).toBeVisible()
  await board.getByLabel('Edit Bug').click()
  await board.getByLabel('Label name').fill('Feature')
  await board.keyboard.press('Enter')
  await expect(board.getByText('already taken')).toBeVisible()
  await board.reload()
  await expect(board.getByRole('heading', { level: 1 })).toHaveText('Launch plan')
  await expect(board.getByTitle('Show only Ava Cole')).toBeVisible()
  await expect(board.getByTitle('Filter by Bug')).toBeVisible()
})

test('back up, start over and restore', async ({ board }) => {
  const option = async (name: string) => {
    await board.getByLabel('Board options').click()
    await board.getByRole('button', { name }).click()
  }
  await board.getByLabel('Mark “Weekly digest email” as done').click()
  const download = board.waitForEvent('download')
  await option('Save a backup')
  const path = await (await download).path()
  await option('Start over')
  await board.getByRole('dialog').getByRole('button', { name: 'Start over' }).click()
  await expect(column(board, 'In Review').getByText('Weekly digest email')).toBeVisible()

  await board.getByLabel('Backup file').setInputFiles({ name: 'wrong.json', mimeType: 'application/json', buffer: Buffer.from('{}') })
  await board.getByRole('button', { name: 'Replace', exact: true }).click()
  await expect(board.getByText('isn’t a Stride backup')).toBeVisible()
  await expect(column(board, 'In Review').getByText('Weekly digest email')).toBeVisible()

  await board.getByLabel('Backup file').setInputFiles(path)
  await board.getByRole('button', { name: 'Replace', exact: true }).click()
  await expect(column(board, 'Done').getByText('Weekly digest email')).toBeVisible()
})

test('search, filter and clear', async ({ board }) => {
  await board.getByTitle('Show only tasks that are overdue').click()
  await expect(board.getByRole('group', { name: 'Press Enter' })).toHaveCount(1)
  await board.keyboard.press('/')
  await board.keyboard.type('zzz')
  await board.getByRole('button', { name: 'Show everything' }).click()
  await expect(board.getByRole('group', { name: 'Press Enter' })).toHaveCount(8)
})

test('status filters work with the keyboard, combine, and carry to list view', async ({ board }) => {
  await board.getByRole('button', { name: /^Filter/ }).focus()
  await board.keyboard.press('Enter')
  await expect(board.getByRole('checkbox', { name: 'To Do', exact: true })).toBeFocused()
  const review = board.getByRole('checkbox', { name: 'In Review', exact: true })
  await review.focus()
  await board.keyboard.press('Space')
  await expect(card(board, 'Weekly digest email')).toBeVisible()
  await expect(card(board, 'Design onboarding empty states')).toHaveCount(0)
  await board.getByRole('checkbox', { name: 'To Do', exact: true }).check()
  await expect(card(board, 'Design onboarding empty states')).toBeVisible()
  await board.keyboard.press('Escape')
  await board.getByRole('button', { name: 'Remove filter: To Do' }).click()
  await board.getByRole('button', { name: 'List view' }).click()
  await expect(board.getByText('Weekly digest email', { exact: true })).toBeVisible()
  await expect(board.getByText('Design onboarding empty states', { exact: true })).toHaveCount(0)
  await board.getByRole('button', { name: 'Clear all', exact: true }).click()
  await expect(board.getByText('Design onboarding empty states', { exact: true })).toBeVisible()
})

test('list view sorts, and both choices are remembered', async ({ board }) => {
  await board.keyboard.press('v')
  await board.getByLabel('Sort by').selectOption('priority')
  await board.reload()
  await expect(board.getByLabel('Sort by')).toHaveValue('priority')
  await expect(board.getByRole('region', { name: 'To Do' }).getByRole('listitem').last()).toContainText('Interview five people')
})

test('the list groups by due date or person, and a shared task is only counted once', async ({ board }) => {
  await board.keyboard.press('v')
  await board.getByLabel('Group by').selectOption('due')
  await expect(board.getByRole('region', { name: 'Finished' }).getByRole('listitem')).not.toHaveCount(0)
  await expect(board.getByRole('region', { name: 'To Do' })).toHaveCount(0)
  await board.reload()
  await expect(board.getByLabel('Group by')).toHaveValue('due')

  await board.getByLabel('Group by').selectOption('person')
  await board.getByText('Weekly digest email').first().click()
  await board.getByRole('dialog').getByRole('button', { name: 'Mia Lopez' }).click()
  await board.getByRole('dialog').getByRole('button', { name: 'Leo Park' }).click()
  await board.keyboard.press('Escape')
  const rows = board.getByRole('listitem').filter({ hasText: 'Weekly digest email' })
  expect(await rows.count()).toBeGreaterThan(1)
  await board.getByRole('button', { name: 'Select', exact: true }).click()
  await rows.first().getByRole('checkbox').press('Space')
  await expect(rows.last().getByRole('checkbox')).toBeChecked()
  await expect(board.getByText('1 selected')).toBeVisible()
  await board.getByLabel('Select all').check()
  await expect(board.getByText('8 selected')).toBeVisible()
})

// The sample's dates follow today, so these pin the clock to the middle of a month.
test.describe('calendar view', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 5, 10, 12))
    await page.goto('/')
    await page.getByRole('button', { name: 'Calendar view' }).click()
  })
  const day = (page: Page, iso: string) => page.locator(`[data-day="${iso}"]`)

  test('shows tasks on their due dates and is remembered', async ({ page }) => {
    await expect(day(page, '2026-06-10')).toHaveAttribute('aria-current', 'date')
    await expect(day(page, '2026-06-09').getByRole('button', { name: /Fix drag flicker in Safari.*In Progress.*overdue/ })).toBeVisible()
    await expect(day(page, '2026-06-07').getByRole('button', { name: /^Keep every guest/ })).not.toHaveAccessibleName(/overdue/)
    await page.reload()
    await page.getByRole('button', { name: 'Next month' }).click()
    await expect(page.getByRole('heading', { name: 'July 2026' })).toBeVisible()
    await expect(page.getByRole('button', { name: /Safari/ })).toHaveCount(0)
    await page.getByRole('button', { name: 'This month' }).click()
    await day(page, '2026-06-09').getByRole('button', { name: /Safari/ }).press('Enter')
    await expect(page.getByRole('dialog', { name: 'Safari' })).toBeVisible()
  })

  test('dragging to another day changes the due date, with undo', async ({ page }) => {
    const from = (await day(page, '2026-06-12').getByRole('button', { name: /^Weekly digest/ }).boundingBox())!
    const to = (await day(page, '2026-06-18').boundingBox())!
    await page.mouse.move(from.x + 20, from.y + 10)
    await page.mouse.down()
    await page.mouse.move(to.x + 40, to.y + 50, { steps: 8 })
    await page.mouse.up()
    await expect(day(page, '2026-06-18').getByText('Weekly digest email')).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await undo(page)
    await expect(day(page, '2026-06-12').getByText('Weekly digest email')).toBeVisible()
  })

  test('a day can add a task, and a busy day folds and unfolds', async ({ page }) => {
    const cell = day(page, '2026-06-24')
    for (const title of ['One', 'Two', 'Three', 'Four', 'Five']) {
      await cell.getByRole('button', { name: 'New task due June 24' }).click()
      await page.getByLabel('Task title').fill(title)
      await page.keyboard.press('Enter')
      await expect(page.getByRole('dialog')).toHaveCount(0)
    }
    await expect(cell.getByRole('listitem')).toHaveCount(3)
    await cell.getByRole('button', { name: 'Show 2 more on June 24' }).click()
    await expect(cell.getByRole('listitem')).toHaveCount(5)
  })

  test('tasks without a date are one click away, and filters apply', async ({ page }) => {
    await page.getByRole('button', { name: '2 without a due date' }).click()
    await expect(page.getByText('Let people reorder labels')).toBeVisible()
    await expect(page.getByText('Weekly digest email')).toHaveCount(0)
    await page.getByRole('button', { name: 'Clear all' }).click()
    await page.getByRole('button', { name: 'Calendar view' }).click()
    await page.getByRole('textbox', { name: 'Search tasks' }).fill('digest')
    await expect(page.locator('td').getByRole('listitem')).toHaveCount(1)
  })
})

test('command menu opens a task, and focus stays inside the dialog', async ({ board }) => {
  await board.keyboard.press('ControlOrMeta+k')
  await board.keyboard.type('safari')
  await board.keyboard.press('Enter')
  await expect(board.getByRole('dialog', { name: 'Safari' })).toBeVisible()
  for (let i = 0; i < 35; i++) await board.keyboard.press('Tab')
  expect(await board.evaluate(() => !!document.activeElement?.closest('[role=dialog]'))).toBe(true)
})

test('another tab stays in step', async ({ board, context }) => {
  const other = await context.newPage()
  await other.goto('/')
  await other.getByLabel('Mark “Weekly digest email” as done').click()
  await expect(column(board, 'Done').getByText('Weekly digest email')).toBeVisible()
})

test('several tasks change together, with one undo', async ({ board }) => {
  await board.keyboard.press('v')
  await board.getByRole('button', { name: 'Select', exact: true }).click()
  const bar = board.getByRole('group', { name: 'Selected tasks' })
  await expect(bar.getByLabel('Select all')).toBeFocused()
  await expect(bar.getByRole('button', { name: 'Status' })).toBeDisabled()
  // Shift-click ticks everything in between.
  await board.getByText('Design onboarding empty states').click()
  await board.getByText('Let people reorder labels').click({ modifiers: ['Shift'] })
  await expect(bar.getByRole('status')).toHaveText('3 selected')
  await expect(board.getByRole('dialog')).toHaveCount(0)

  const review = board.getByRole('region', { name: 'In Review' })
  await bar.getByRole('button', { name: 'Status' }).click()
  await bar.getByRole('button', { name: 'In Review' }).click()
  await expect(board.getByText('3 tasks moved to In Review')).toBeVisible()
  await expect(review.getByRole('listitem')).toHaveText([/Design onboarding/, /Interview five/, /Let people/, /Weekly digest/])
  await undo(board)
  await expect(board.getByRole('region', { name: 'To Do' }).getByRole('listitem')).toHaveText([/Design onboarding/, /Interview five/, /Let people/])

  await bar.getByRole('button', { name: 'Add label' }).click()
  await bar.getByRole('button', { name: 'Bug' }).click()
  await expect(board.getByText('3 tasks labeled Bug')).toBeVisible()
  await board.reload()
  await expect(board.getByRole('region', { name: 'To Do' }).getByText('Bug', { exact: true })).toHaveCount(3)
})

test('several tasks can be deleted from the keyboard and brought back', async ({ board }) => {
  await board.keyboard.press('v')
  await board.getByRole('button', { name: 'Select', exact: true }).focus()
  await board.keyboard.press('Enter')
  await board.keyboard.press('Space') // Select all has focus
  await expect(board.getByText('8 selected')).toBeVisible()
  await board.getByRole('checkbox', { name: 'Weekly digest email' }).press('Space')
  await expect(board.getByText('7 selected')).toBeVisible()
  await board.getByRole('button', { name: 'Delete', exact: true }).press('Enter')
  await expect(board.getByRole('listitem').filter({ hasText: /digest|labels|Safari/ })).toHaveCount(1)
  await expect(board.getByRole('button', { name: 'Select', exact: true })).toBeFocused()
  await undo(board)
  await expect(board.getByText('Let people reorder labels')).toBeVisible()
  // Escape closes an open menu first, then stops selecting.
  await board.getByRole('button', { name: 'Select', exact: true }).click()
  await board.getByText('Weekly digest email').click()
  await board.getByRole('button', { name: 'Due date' }).click()
  await board.keyboard.press('Escape')
  await expect(board.getByText('1 selected')).toBeVisible()
  await board.keyboard.press('Escape')
  await expect(board.getByRole('group', { name: 'Selected tasks' })).toHaveCount(0)
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`no accessibility violations (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    // Show "Ctrl" rather than "⌘" everywhere: the contrast check skips single symbols.
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'platform', { get: () => 'Win32' })
      Object.defineProperty(navigator, 'userAgentData', { get: () => undefined })
    })
    await page.goto('/')
    await expect(page.getByText('Weekly digest email')).toBeVisible()
    const audit = async (screen: string) => {
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
      expect(violations.map((v) => `${v.id}: ${v.nodes[0].html}`), screen).toEqual([])
    }
    await expect(page.getByText('Ctrl', { exact: true }).first()).toBeVisible()
    await audit('board')
    await page.getByRole('button', { name: /^Filter/ }).click()
    await audit('status filter menu')
    await page.keyboard.press('Escape')
    await page.getByLabel('Board options').click()
    await audit('options menu')
    await page.keyboard.press('Escape')
    await page.getByLabel('Edit Bug').click()
    await audit('editing a label')
    await page.keyboard.press('Escape')
    await card(page, 'Weekly digest email').click()
    await audit('task')
    await page.keyboard.press('Escape')
    await page.keyboard.press('c')
    await audit('new task')
    await page.keyboard.press('Escape')
    await page.keyboard.press('ControlOrMeta+k')
    await audit('command menu')
    await page.keyboard.press('Escape')
    await page.keyboard.press('v')
    await audit('list')
    await page.getByLabel('Group by').selectOption('due')
    await audit('list grouped by due date')
    await page.getByRole('button', { name: 'Select', exact: true }).click()
    await page.getByLabel('Select all').check()
    await page.getByRole('button', { name: 'Due date' }).click()
    await audit('selecting in the list')
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await page.keyboard.press('v')
    await expect(page.getByRole('table')).toBeVisible()
    await audit('calendar')
  })
}

test('export uses the current filter and downloads a readable CSV by keyboard', async ({ board }) => {
  await board.getByLabel('Search tasks').filter({ visible: true }).fill('Weekly digest email')
  await expect(card(board, 'Design onboarding empty states')).toHaveCount(0)
  await board.getByLabel('Board options').filter({ visible: true }).press('Enter')
  const exportButton = board.getByRole('button', { name: 'Export tasks (CSV)' })
  await board.keyboard.press('Tab')
  await expect(exportButton).toBeFocused()
  const [download] = await Promise.all([board.waitForEvent('download'), board.keyboard.press('Enter')])
  expect(download.suggestedFilename()).toMatch(/^stride-tasks-\d{4}-\d{2}-\d{2}\.csv$/)
  const csv = await readFile(await download.path(), 'utf8')
  expect(csv).toContain('"Title","Status","Priority"')
  expect(csv).toContain('"Weekly digest email","In Review"')
  expect(csv).not.toContain('Design onboarding empty states')
})

const paste = (board: Page, text: string) =>
  board.evaluate((value) => {
    const data = new DataTransfer()
    data.setData('text/plain', value)
    document.activeElement!.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
  }, text)
const LIST = '## Party\n- Book the venue friday\n- Send invitations @mia !high\n  - Write the text\n  - [x] Find addresses\n- [x] Pick a date'

test('a list pasted into quick add becomes tasks, in order, with one undo', async ({ board }) => {
  const todo = column(board, 'To Do')
  await todo.getByText('Quick add').click()
  await paste(board, LIST)
  const dialog = board.getByRole('dialog', { name: 'Add a list of tasks' })
  const rows = dialog.getByRole('list', { name: 'Tasks to add' }).locator('> li')
  await expect(rows).toHaveCount(3)
  await expect(rows.nth(1)).toContainText('2 checklist items')
  await expect(dialog).toContainText('Leaving out 1 heading.')
  await dialog.getByRole('button', { name: 'Keep “friday” in the title instead' }).click()
  await expect(rows.first()).toContainText('Book the venue friday')
  await dialog.getByRole('button', { name: 'Add 3 tasks' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(todo.getByRole('group').nth(0)).toContainText('Book the venue friday')
  await expect(todo.getByRole('group').nth(1)).toContainText('Send invitations')
  await expect(todo.getByRole('group').nth(1)).toContainText('1/2')
  await expect(card(board, 'Send invitations').getByLabel('Assigned to Mia Lopez')).toBeVisible()
  await expect(column(board, 'Done').getByRole('group').first()).toContainText('Pick a date')
  await undo(board)
  await expect(card(board, 'Book the venue friday')).toHaveCount(0)
  await expect(card(board, 'Pick a date')).toHaveCount(0)
})

test('one pasted line stays in quick add', async ({ board }) => {
  await column(board, 'To Do').getByText('Quick add').click()
  await paste(board, 'Just one task\n')
  await expect(board.getByRole('dialog')).toHaveCount(0)
})

test('a list can be typed from the command menu, survives closing by accident, and works by keyboard', async ({ board }) => {
  const open = async () => {
    await board.keyboard.press('ControlOrMeta+k')
    await board.keyboard.type('add a list')
    await board.keyboard.press('Enter')
  }
  await open()
  const dialog = board.getByRole('dialog', { name: 'Add a list of tasks' })
  await expect(dialog.getByRole('button', { name: 'Add tasks' })).toBeDisabled()
  await board.keyboard.type('Alpha tomorrow\nBeta #bug')
  await expect(dialog.getByRole('button', { name: 'Add 2 tasks' })).toBeEnabled()
  await board.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await open()
  await expect(dialog.getByLabel('Your list')).toHaveValue('Alpha tomorrow\nBeta #bug')
  await dialog.getByRole('button', { name: 'To Do' }).click()
  await dialog.getByRole('button', { name: 'In Review' }).click()
  await dialog.getByLabel('Your list').press('ControlOrMeta+Enter')
  await expect(column(board, 'In Review').getByRole('group').first()).toContainText('Alpha')
  await open()
  await expect(dialog.getByLabel('Your list')).toHaveValue('')
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the list window has no accessibility violations (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme })
    await board.reload()
    await column(board, 'To Do').getByText('Quick add').click()
    await paste(board, LIST)
    await expect(board.getByRole('button', { name: 'Add 3 tasks' })).toBeVisible()
    await board.waitForTimeout(400)
    expect((await new AxeBuilder({ page: board }).analyze()).violations).toEqual([])
  })
}

test('a list that is too long can’t be added', async ({ board }) => {
  await column(board, 'To Do').getByText('Quick add').click()
  await paste(board, 'Task\n'.repeat(101))
  await expect(board.getByRole('dialog')).toContainText('That’s 101 tasks. You can add up to 100 at a time.')
  await expect(board.getByRole('button', { name: 'Add 101 tasks' })).toBeDisabled()
})

test('lines that couldn’t be saved stay in the window, and trying again adds only those', async ({ board }) => {
  await column(board, 'To Do').getByText('Quick add').click()
  await paste(board, 'First\nSecond\nThird')
  // The demo copies its data before each write, so failing there is a failed save. Only “First” gets through.
  await board.evaluate(() => {
    const real = window.structuredClone
    window.structuredClone = (value, options) => {
      if (JSON.stringify(value).includes('"First"')) throw new Error('Offline')
      return real(value, options)
    }
    Object.assign(window, { goOnline: () => (window.structuredClone = real) })
  })
  const dialog = board.getByRole('dialog', { name: 'Add a list of tasks' })
  await dialog.getByRole('button', { name: 'Add 3 tasks' }).click()
  await expect(dialog.getByRole('alert')).toContainText('couldn’t be saved')
  await expect(dialog.getByLabel('Your list')).toHaveValue('Second\nThird')
  await board.evaluate(() => (window as unknown as { goOnline: () => void }).goOnline())
  await dialog.getByRole('button', { name: 'Add 2 tasks' }).click()
  await expect(dialog).toHaveCount(0)
  for (const title of ['First', 'Second', 'Third']) await expect(card(board, title)).toHaveCount(1)
})

test('save a named search and filter, then restore it after reload by keyboard', async ({ board }) => {
  await board.getByLabel('Search tasks').filter({ visible: true }).fill('Weekly')
  await board.getByRole('button', { name: /^Filter/ }).press('Enter')
  await board.getByRole('checkbox', { name: 'In Review', exact: true }).check()
  const name = board.getByLabel('Save current search and filters')
  await name.fill('Digest review')
  await name.press('Enter')
  await expect(board.getByRole('button', { name: 'Digest review', exact: true })).toBeVisible()
  await board.reload()
  await expect(card(board, 'Design onboarding empty states')).toBeVisible()
  await board.getByRole('button', { name: /^Filter/ }).press('Enter')
  await board.getByRole('button', { name: 'Digest review', exact: true }).press('Enter')
  await expect(board.getByLabel('Search tasks').filter({ visible: true })).toHaveValue('Weekly')
  await expect(board.getByRole('checkbox', { name: 'In Review', exact: true })).toBeChecked()
  await expect(card(board, 'Design onboarding empty states')).toHaveCount(0)
  await expect(card(board, 'Weekly digest email')).toBeVisible()
  await board.getByRole('button', { name: 'Remove saved filter: Digest review' }).press('Enter')
  await expect(board.getByRole('button', { name: 'Digest review', exact: true })).toHaveCount(0)
  await board.keyboard.press('Escape')
  await board.reload()
  await board.getByRole('button', { name: /^Filter/ }).press('Enter')
  await expect(board.getByRole('button', { name: 'Digest review', exact: true })).toHaveCount(0)
})

test('a column limit warns when there are too many tasks', async ({ board }) => {
  const todo = column(board, 'To Do')
  const count = todo.getByRole('button', { name: /Set a limit/ })
  await expect(column(board, 'Done').getByRole('button', { name: /Set a limit/ })).toHaveCount(0)
  await count.click()
  await expect(todo.getByLabel('Most tasks')).toBeFocused()
  await board.keyboard.type('3')
  expect((await new AxeBuilder({ page: board }).analyze()).violations).toEqual([])
  await board.keyboard.press('Enter')
  await expect(todo.getByLabel('Most tasks')).toHaveCount(0)
  await expect(count).toHaveText('3 / 3')
  await todo.getByText('Quick add').click()
  await board.keyboard.type('One too many')
  await board.keyboard.press('Enter')
  await board.keyboard.press('Escape')
  await expect(count).toHaveText('4 / 3')
  await expect(count).toHaveAccessibleName(/over the limit/)
  expect((await new AxeBuilder({ page: board }).analyze()).violations).toEqual([])
  await board.reload()
  await expect(count).toHaveText('4 / 3')
  // Starting over gives a fresh board without old limits.
  await board.getByLabel('Board options').click()
  await board.getByRole('button', { name: 'Start over' }).click()
  await board.getByRole('dialog').getByRole('button', { name: 'Start over' }).click()
  await expect(count).toHaveText('3')
})
