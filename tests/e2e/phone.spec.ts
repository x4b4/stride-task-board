import { readFile } from 'node:fs/promises'
import AxeBuilder from '@axe-core/playwright'
import { card, column, expect, expectFocusClock, savedFocusTimer, test } from './helpers'

test('fits the screen, and the menu and tasks open', async ({ board }) => {
  const fits = () => board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
  expect(await fits()).toBe(true)
  await board.getByLabel('Open menu').tap()
  const logo = board.locator('aside:visible svg[viewBox="0 0 120 120"]')
  await expect(logo).toBeVisible()
  await expect(logo.locator('path').last()).toHaveAttribute('stroke', '#0794f6')
  await expect(board.getByLabel('Edit Bug').filter({ visible: true })).toBeVisible()
  await board.getByLabel('Close menu').tap()
  await board.getByText('Design onboarding empty states').tap()
  await expect(board.getByRole('dialog')).toBeVisible()
  await board.getByLabel('Close', { exact: true }).tap()
  await board.getByRole('button', { name: 'List view' }).tap()
  await expect(board.getByLabel('Sort by')).toBeVisible()
  expect(await fits()).toBe(true)
  for (const by of ['due', 'person', 'label']) {
    await board.getByLabel('Group by').selectOption(by)
    expect(await fits(), by).toBe(true)
  }
})

test('a card’s menu button lines up with its title and leaves no gap under it', async ({ board }) => {
  const short = card(board, 'Let people reorder labels')
  const box = async (part: ReturnType<typeof card>) => (await part.boundingBox())!
  const title = await box(short.locator('p').first())
  const menu = await box(short.locator('[data-task-menu]'))
  const label = await box(short.getByText('Feature', { exact: true }))
  expect(Math.abs(title.y + title.height / 2 - (menu.y + menu.height / 2))).toBeLessThan(2)
  expect(label.y - (title.y + title.height)).toBeLessThan(16)
  // It never covers the row below.
  expect(menu.y + menu.height).toBeLessThanOrEqual(label.y + 1)
  expect(menu.height).toBeGreaterThanOrEqual(36)
})

for (const colorScheme of ['light', 'dark'] as const) {
  test('new list sorts fit a phone (' + colorScheme + ')', async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.getByRole('button', { name: 'List view' }).tap()
    const sort = board.getByLabel('Sort by')
    for (const value of ['title', 'oldest']) {
      await sort.selectOption(value)
      await expect(sort).toHaveValue(value)
      await expect(sort).toBeVisible()
      expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    }
    await board.reload()
    await expect(sort).toHaveValue('oldest')
  })
}

for (const colorScheme of ['light', 'dark'] as const) {
  test('ungrouped list fits the phone (' + colorScheme + ')', async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.getByRole('button', { name: 'List view' }).tap()
    const group = board.getByLabel('Group by')
    await group.selectOption('none')
    const all = board.getByRole('region', { name: 'All tasks' })
    await expect(all.getByRole('listitem')).toHaveCount(8)
    await board.getByLabel('Sort by').selectOption('title')
    await expect(all.getByRole('listitem').last()).toContainText('Weekly digest email')
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await all.getByRole('button', { name: 'Weekly digest email', exact: true }).tap()
    await expect(board.getByRole('dialog')).toBeVisible()
    await board.getByLabel('Close', { exact: true }).tap()
    await board.reload()
    await expect(group).toHaveValue('none')
    await expect(all.getByRole('listitem')).toHaveCount(8)
  })
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`week shows assigned people on phone (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.clock.setFixedTime(new Date(2026, 5, 10, 12))
    await board.evaluate(() => localStorage.clear())
    await board.reload()
    await board.getByRole('button', { name: 'Calendar view' }).tap()
    await board.getByRole('button', { name: 'Week', exact: true }).tap()
    const task = board.getByRole('button', { name: /^Keyboard shortcuts for the whole board/ }).filter({ visible: true })
    const people = task.getByLabel('Assigned to Ava Chen, Leo Park')
    await expect(people).toBeVisible()
    expect((await task.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    const late = board.getByRole('button', { name: /^Fix drag flicker in Safari/ }).filter({ visible: true })
    await expect(late.getByLabel('Assigned to Leo Park')).toBeVisible()
    await expect(late.getByText('Overdue', { exact: true })).toBeVisible()
    await task.press('Enter')
    await expect(board.getByRole('dialog')).toBeVisible()
    await board.getByLabel('Close', { exact: true }).tap()
    await board.getByRole('button', { name: 'Next week' }).tap()
    const unassigned = board.getByRole('button', { name: /^Interview five people about weekly planning/ }).filter({ visible: true })
    await expect(unassigned).toBeVisible()
    await expect(unassigned.getByLabel(/^Assigned to/)).toHaveCount(0)
    await board.getByRole('button', { name: 'Month', exact: true }).tap()
    await expect(task).toBeVisible()
    await expect(people).toHaveCount(0)
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })
}

test('a week lists all seven days on a phone', async ({ board }) => {
  await board.clock.setFixedTime(new Date(2026, 5, 10, 12))
  await board.getByRole('button', { name: 'Calendar view' }).tap()
  await board.getByRole('button', { name: 'Today', exact: true }).tap()
  await board.getByRole('button', { name: 'Week', exact: true }).tap()
  await expect(board.getByRole('heading', { name: 'June 7 – 13, 2026' })).toBeVisible()
  await expect(board.getByRole('button', { name: /^New task due June/ }).filter({ visible: true })).toHaveCount(7)
  await expect(board.getByRole('button', { name: 'Show all days' })).toHaveCount(0)
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`open a chosen month date as a week on phone (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.clock.setFixedTime(new Date(2026, 5, 10, 12))
    await board.evaluate(() => localStorage.clear())
    await board.reload()
    await board.getByRole('button', { name: 'Calendar view' }).tap()
    await board.getByRole('button', { name: 'Show all days' }).tap()
    const search = board.getByLabel('Search tasks').filter({ visible: true })
    await search.fill('digest')
    const opener = board.getByRole('button', { name: /Show week of June 30, 2026/ }).filter({ visible: true })
    expect((await opener.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    expect((await new AxeBuilder({ page: board }).include('[data-calendar-date]').analyze()).violations).toEqual([])
    await opener.tap()
    await expect(board.getByRole('heading', { name: 'Jun 28 – Jul 4, 2026' })).toBeVisible()
    await expect(board.getByRole('button', { name: /^New task due/ }).filter({ visible: true })).toHaveCount(7)
    const date = board.locator('[data-calendar-date="2026-06-30"]:visible')
    await expect(date).toBeFocused()
    await expect(date).toBeInViewport()
    await expect(search).toHaveValue('digest')
    await expect(board.getByRole('button', { name: 'Show all days' })).toHaveCount(0)
    await board.getByRole('button', { name: 'Month', exact: true }).tap()
    await expect(board.getByRole('heading', { name: 'June 2026' })).toBeVisible()
    await expect(board.getByRole('button', { name: 'Show all days' })).toHaveAttribute('aria-pressed', 'true')
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })
}

test('calendar lists the month’s busy days on a phone', async ({ board }) => {
  await board.clock.setFixedTime(new Date()) // the day can't change mid-test
  await board.getByRole('button', { name: 'Calendar view' }).tap()
  await expect(board.getByRole('table')).toBeHidden()
  await board.getByRole('button', { name: /^New task due/ }).first().tap()
  await board.getByLabel('Task title').fill('Buy film')
  await board.getByRole('button', { name: 'Create task' }).tap()
  await board.getByRole('button', { name: /^Buy film/ }).tap()
  await expect(board.getByRole('dialog')).toBeVisible()
  await board.getByLabel('Close', { exact: true }).tap()
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

for (const colorScheme of ['light', 'dark'] as const) {
  test('match count fits a phone (' + colorScheme + ')', async ({ board }) => {
    await board.emulateMedia({ colorScheme })
    const summary = board.locator('main p[aria-live="polite"]').first()
    const search = board.getByLabel('Search tasks').filter({ visible: true })
    await search.fill('digest email')
    await expect(summary).toHaveText('1 match · 8 total')
    await expect(summary).toBeVisible()
    expect(await summary.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
    await search.fill('no exact match for this')
    await expect(summary).toHaveText('0 matches · 8 total')
    await board.getByRole('button', { name: 'Show everything' }).tap()
    await expect(summary).toHaveText('6 open, 1 overdue')
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })
}

test('status filter is usable on a phone', async ({ board }) => {
  await board.getByRole('button', { name: /^Filter/ }).tap()
  await board.getByRole('checkbox', { name: 'In Review', exact: true }).check()
  await board.getByRole('button', { name: /^Filter/ }).tap()
  await expect(board.getByText('Weekly digest email', { exact: true })).toBeVisible()
  await expect(board.getByText('Design onboarding empty states', { exact: true })).toHaveCount(0)
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await board.getByRole('button', { name: 'Remove filter: In Review' }).tap()
  await expect(board.getByText('Design onboarding empty states', { exact: true })).toBeVisible()
})

test('several tasks can be changed on a phone', async ({ board }) => {
  await board.getByRole('button', { name: 'List view' }).tap()
  await board.getByRole('button', { name: 'Select', exact: true }).tap()
  await board.getByText('Weekly digest email').tap()
  await board.getByText('Let people reorder labels').tap()
  const fits = () => board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
  for (const name of ['Status', 'Priority', 'Due date', 'Labels', 'People']) {
    const button = board.getByRole('button', { name, exact: true })
    await button.tap()
    const panel = (await button.locator('xpath=following-sibling::div').boundingBox())!
    expect(panel.x, name).toBeGreaterThanOrEqual(0)
    expect(panel.x + panel.width, name).toBeLessThanOrEqual(await board.evaluate(() => innerWidth))
    expect(await fits()).toBe(true)
    await button.tap()
  }
  await board.getByRole('button', { name: 'People', exact: true }).tap()
  await board.getByRole('button', { name: 'Assign Leo Park', exact: true }).tap()
  await expect(board.getByText('2 tasks assigned to Leo Park')).toBeVisible()
  await board.getByRole('button', { name: 'People', exact: true }).tap()
  await board.getByRole('button', { name: 'Remove Leo Park', exact: true }).tap()
  await expect(board.getByText('2 tasks unassigned from Leo Park')).toBeVisible()
  const digest = board.getByRole('listitem').filter({ has: board.getByRole('checkbox', { name: 'Weekly digest email' }) })
  await expect(digest.getByLabel('Assigned to Ava Chen')).toBeVisible()
  expect(await fits()).toBe(true)
  await board.getByRole('button', { name: 'Labels', exact: true }).tap()
  await expect(board.getByRole('button', { name: 'Add Feature', exact: true })).toHaveCount(0)
  await board.getByRole('button', { name: 'Remove Feature', exact: true }).tap()
  await expect(board.getByText('2 tasks without the Feature label')).toBeVisible()
  await expect(digest.getByText('Feature', { exact: true })).toHaveCount(0)
  expect(await fits()).toBe(true)

})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`phone calendar lets you plan a task on an empty future date (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme })
    await board.clock.setFixedTime(new Date(2026, 5, 10, 12))
    await board.evaluate(() => localStorage.clear())
    await board.reload()
    await board.getByRole('button', { name: 'Calendar view' }).tap()
    await board.getByRole('button', { name: 'Next month' }).tap()
    await expect(board.getByText('Nothing is due in July.')).toBeVisible()
    const all = board.getByRole('button', { name: 'Show all days' })
    await all.press('Enter')
    await expect(all).toHaveAttribute('aria-pressed', 'true')
    await board.getByRole('button', { name: 'New task due July 17' }).tap()
    await board.getByLabel('Task title').fill('Plan July release')
    await board.getByRole('button', { name: 'Create task' }).tap()
    await expect(board.getByRole('region', { name: 'Friday, July 17' }).getByRole('button', { name: /^Plan July release/ })).toBeVisible()
    await all.tap()
    await expect(all).toHaveAttribute('aria-pressed', 'false')
    await expect(board.getByRole('region', { name: 'Saturday, July 18' })).toBeHidden()
    await expect(board.getByRole('button', { name: /^Plan July release/ })).toBeVisible()
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`jump and scroll to today's date on phone (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.clock.setFixedTime(new Date(2026, 5, 25, 12))
    await board.evaluate(() => localStorage.clear())
    await board.reload()
    await board.getByRole('button', { name: 'Calendar view' }).tap()
    await board.getByRole('button', { name: 'Show all days' }).tap()
    const today = board.getByRole('button', { name: 'Today', exact: true })
    const date = board.locator('[data-calendar-date="2026-06-25"]:visible')
    await expect(date).not.toBeInViewport()
    await today.tap()
    await expect(date).toBeFocused()
    await expect(date).toBeInViewport({ ratio: 1 })
    await board.getByRole('button', { name: 'Next month' }).tap()
    await expect(board.getByRole('heading', { name: 'July 2026' })).toBeVisible()
    await today.tap()
    await expect(date).toBeFocused()
    await expect(date).toBeInViewport({ ratio: 1 })
    await expect(board.getByRole('button', { name: 'Show all days' })).toHaveAttribute('aria-pressed', 'true')
    await board.getByRole('button', { name: 'Show all days' }).tap()
    await board.getByLabel('Search tasks').filter({ visible: true }).fill('no matching task')
    await today.tap()
    await expect(date).toBeFocused()
    await expect(date).toBeInViewport()
    await expect(board.getByLabel('Search tasks').filter({ visible: true })).toHaveValue('no matching task')
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })

  test(`jump directly to another calendar month on phone (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.clock.setFixedTime(new Date(2026, 5, 10, 12))
    await board.evaluate(() => localStorage.clear())
    await board.reload()
    await board.getByRole('button', { name: 'Calendar view' }).tap()
    await board.getByRole('heading', { name: 'June 2026' }).getByRole('button').tap()
    const chooser = board.getByRole('group', { name: 'Choose month' })
    await chooser.getByRole('button', { name: 'Next year' }).tap()
    const target = chooser.getByRole('button', { name: 'October 2027' })
    const box = (await target.boundingBox())!
    expect(box.height).toBeGreaterThanOrEqual(44)
    const panel = (await chooser.boundingBox())!
    expect(panel.x + panel.width).toBeLessThanOrEqual(await board.evaluate(() => innerWidth))
    await target.tap()
    await expect(board.getByRole('heading', { name: 'October 2027' })).toBeVisible()
    await expect(board.getByText('Nothing is due in October.')).toBeVisible()
    await board.getByRole('button', { name: 'Show all days' }).tap()
    await expect(board.getByRole('region', { name: 'Friday, October 1', exact: true })).toBeVisible()
    await board.getByRole('button', { name: 'Today', exact: true }).tap()
    await expect(board.getByRole('heading', { name: 'June 2026' })).toBeVisible()
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`jump from a task menu to its future month on phone (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.clock.setFixedTime(new Date(2026, 5, 10, 12))
    await board.evaluate(() => localStorage.clear())
    await board.reload()
    await board.getByRole('button', { name: 'Calendar view' }).tap()
    await board.getByRole('button', { name: 'Next month' }).tap()
    const all = board.getByRole('button', { name: 'Show all days' })
    await all.tap()
    await board.getByRole('button', { name: 'New task due July 17' }).tap()
    await board.getByLabel('Task title').fill('Future appointment')
    await board.getByRole('button', { name: 'Create task' }).tap()
    await board.getByRole('button', { name: 'Today', exact: true }).tap()
    await board.getByRole('button', { name: 'List view' }).tap()
    await board.getByRole('button', { name: 'Change “Future appointment”' }).tap()
    await board.getByRole('button', { name: 'Show on calendar' }).tap()
    const task = board.getByRole('region', { name: 'Friday, July 17' }).getByRole('button', { name: /^Future appointment/ })
    await expect(board.getByRole('heading', { name: 'July 2026' })).toBeVisible()
    await expect(task).toBeFocused()
    await expect(all).toHaveAttribute('aria-pressed', 'true')
    await expect(board.getByRole('region', { name: 'Saturday, July 18' })).toBeVisible()
    await board.getByRole('button', { name: 'List view' }).tap()
    await board.getByRole('button', { name: 'Calendar view' }).tap()
    await expect(board.getByRole('heading', { name: 'July 2026' })).toBeVisible()
    await expect(all).toHaveAttribute('aria-pressed', 'true')
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })
}

for (const colorScheme of ['light', 'dark'] as const) {
  test('phone exports tasks from board options (' + colorScheme + ')', async ({ board }) => {
    await board.emulateMedia({ colorScheme })
    await board.getByLabel('Open menu').tap()
    await board.getByLabel('Board options').filter({ visible: true }).tap()
    const button = board.getByRole('button', { name: 'Export tasks (CSV)' })
    await expect(button).toBeVisible()
    const box = (await button.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(await board.evaluate(() => innerWidth))
    const [download] = await Promise.all([board.waitForEvent('download'), button.tap()])
    const csv = await readFile(await download.path(), 'utf8')
    expect(csv).toContain('Weekly digest email')
    expect(csv).toContain('Design onboarding empty states')
  })
}

for (const colorScheme of ['light', 'dark'] as const) {
  test('phone exports selected tasks (' + colorScheme + ')', async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.getByRole('button', { name: 'List view' }).tap()
    await board.getByRole('button', { name: 'Select', exact: true }).tap()
    const button = board.getByRole('button', { name: 'Export CSV', exact: true })
    await expect(button).toBeDisabled()
    // The row label deliberately covers the whole row as a larger touch target.
    await board.getByText('Design onboarding empty states', { exact: true }).tap()
    await expect(board.getByRole('checkbox', { name: 'Design onboarding empty states' })).toBeChecked()
    await expect(button).toBeInViewport()
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    const [download] = await Promise.all([board.waitForEvent('download'), button.tap()])
    const csv = await readFile(await download.path(), 'utf8')
    expect(csv).toContain('Design onboarding empty states')
    expect(csv).not.toContain('Weekly digest email')
    await expect(board.getByText('1 selected')).toBeVisible()
  })
}

test('a list of tasks can be added on a phone', async ({ board }) => {
  await board.getByRole('button', { name: 'Open menu' }).tap()
  await board.getByRole('button', { name: 'Board options' }).tap()
  await board.getByRole('button', { name: 'Add a list of tasks' }).tap()
  const dialog = board.getByRole('dialog', { name: 'Add a list of tasks' })
  await dialog.getByLabel('Your list').fill('- Milk #bug @mia !high tomorrow\n- Bread\n  - Rye')
  const add = dialog.getByRole('button', { name: 'Add 2 tasks' })
  await expect(add).toBeInViewport()
  expect(await board.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  await add.tap()
  await expect(board.getByText('2 tasks added')).toBeVisible()
})

for (const colorScheme of ['light', 'dark'] as const) {
  test('phone saves and reapplies a filter (' + colorScheme + ')', async ({ board }) => {
    await board.emulateMedia({ colorScheme })
    await board.getByRole('button', { name: /^Filter/ }).tap()
    await board.getByRole('checkbox', { name: 'In Review', exact: true }).check()
    await board.getByLabel('Save current search and filters').fill('Review')
    await board.getByRole('button', { name: 'Save', exact: true }).tap()
    await expect(board.getByRole('button', { name: 'Review', exact: true })).toBeVisible()
    await board.reload()
    await board.getByRole('button', { name: /^Filter/ }).tap()
    const preset = board.getByRole('button', { name: 'Review', exact: true })
    await preset.scrollIntoViewIfNeeded()
    const box = (await preset.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(await board.evaluate(() => innerWidth))
    await preset.tap()
    await board.getByRole('button', { name: /^Filter/ }).tap()
    await expect(board.getByText('Weekly digest email', { exact: true })).toBeVisible()
    await expect(board.getByText('Design onboarding empty states', { exact: true })).toHaveCount(0)
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })
}

test('a column limit can be set on a phone', async ({ board }) => {
  const count = column(board, 'To Do').getByRole('button', { name: /Set a limit/ })
  await count.tap()
  await board.getByLabel('Most tasks').fill('2')
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await board.getByRole('heading', { level: 1 }).tap()
  await expect(count).toHaveText('3 / 2')
})

for (const colorScheme of ['light', 'dark'] as const) {
  test('phone task history uses one optional compact disclosure (' + colorScheme + ')', async ({ board }) => {
    await board.emulateMedia({ colorScheme })
    await board.getByText('Weekly digest email', { exact: true }).tap()
    const panel = board.getByRole('dialog')
    await expect(panel.getByText(/^Created /)).toBeHidden()
    const title = panel.getByLabel('Task title')
    for (const name of ['One change', 'Two change', 'Three change']) {
      await title.fill(name)
      await title.press('Enter')
      await expect(panel.getByText('“' + name + '”', { exact: true })).toBeVisible()
    }
    const more = panel.getByRole('button', { name: 'Show 1 earlier update' })
    await more.tap()
    await expect(panel.getByText('created this task')).toBeVisible()
    const less = panel.getByRole('button', { name: 'Hide earlier updates' })
    await less.tap()
    await expect(panel.getByText('created this task')).toHaveCount(0)
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`fold list sections on a phone (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.getByRole('button', { name: 'List view' }).tap()
    const done = board.getByRole('region', { name: 'Done' })
    const heading = done.getByRole('button', { name: /^Done 2$/ })
    await heading.tap()
    await expect(heading).toHaveAttribute('aria-expanded', 'false')
    await expect(done.getByRole('listitem')).toHaveCount(0)
    await expect(board.getByRole('region', { name: 'To Do' }).getByRole('listitem')).toHaveCount(3)
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    const box = (await heading.boundingBox())!
    expect(box.height).toBeGreaterThanOrEqual(32)
    await heading.tap()
    await expect(heading).toHaveAttribute('aria-expanded', 'true')
    await expect(done.getByRole('listitem')).toHaveCount(2)
  })
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`find a task by its checklist from Jump to on a phone (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.getByLabel('Open menu').tap()
    await board.getByRole('button', { name: /^Jump to/ }).tap()
    const search = board.getByRole('combobox', { name: 'Search tasks and actions' })
    await search.fill('empty columns')
    const result = board.getByRole('option', { name: /Design onboarding empty states/ })
    await expect(result).toBeVisible()
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await result.tap()
    await expect(board.getByRole('dialog', { name: 'Task: Design onboarding empty states' })).toBeVisible()
    await expect(board.getByRole('checkbox', { name: 'Empty columns' })).toBeVisible()
  })
}

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`repeat (${colorScheme})`, () => {
    test.use({ colorScheme })
    test('a task can be set to repeat on a phone', async ({ board }) => {
      await board.getByText('Weekly digest email').tap()
      await board.getByRole('button', { name: 'Repeat: Never' }).tap()
      const month = board.getByRole('button', { name: 'Every month' })
      await expect(month).toBeInViewport({ ratio: 1 })
      await month.tap()
      await expect(board.getByRole('button', { name: 'Repeat: Every month' })).toBeVisible()
      await board.keyboard.press('Escape')
      await board.getByRole('button', { name: 'Mark “Weekly digest email” as done' }).tap()
      await expect(board.getByText(/Next one due/)).toBeVisible()
      await expect(board.locator('[data-sonner-toast]')).toHaveCSS('opacity', '1')
      expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      expect((await new AxeBuilder({ page: board }).analyze()).violations).toEqual([])
    })
  })
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`phone duplicates a task and opens the copy (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.getByText('Design onboarding empty states', { exact: true }).tap()
    const drawer = board.getByRole('dialog')
    await drawer.getByRole('button', { name: 'Duplicate task' }).tap()
    await expect(drawer.getByLabel('Task title')).toHaveValue('Design onboarding empty states (copy)')
    await expect(drawer.getByText('0 of 3')).toBeVisible()
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await drawer.getByRole('button', { name: 'Close', exact: true }).tap()
    await expect(drawer).toHaveCount(0)
  })
}

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`checklist edit (${colorScheme})`, () => {
    test.use({ colorScheme, reducedMotion: 'reduce' })
    test('edit checklist wording on a phone', async ({ board }) => {
      expect(await board.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(colorScheme === 'dark')
      await board.getByText('Design onboarding empty states', { exact: true }).tap()
      const checklist = board.getByRole('region', { name: 'Checklist' })
      const edit = checklist.getByRole('button', { name: 'Edit “First-run board”' })
      await expect(edit).toHaveCSS('opacity', '1')
      await edit.tap()
      const field = checklist.getByRole('textbox', { name: 'Edit checklist item' })
      await field.fill('Cancel this')
      await expect(field).toBeInViewport({ ratio: 1 })
      expect((await new AxeBuilder({ page: board }).analyze()).violations).toEqual([])
      await checklist.getByRole('button', { name: 'Cancel checklist edit' }).tap()
      await expect(checklist.getByRole('checkbox', { name: 'First-run board' })).toBeChecked()
      await edit.tap()
      await field.fill('Check onboarding flow before publishing')
      await checklist.getByRole('button', { name: 'Save checklist item' }).tap()
      await expect(checklist.getByRole('checkbox', { name: 'Check onboarding flow before publishing' })).toBeChecked()
      await expect(checklist.getByText('1 of 3')).toBeVisible()
      expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    })
  })
}

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`task menu (${colorScheme})`, () => {
    test.use({ colorScheme, reducedMotion: 'reduce' })
    test('tap three dots in board, list and calendar without opening details', async ({ board }) => {
      const title = 'Design onboarding empty states'
      const change = board.getByRole('button', { name: `Change “${title}”` }).filter({ visible: true })
      const menu = board.getByRole('dialog', { name: `Change “${title}”` })
      await change.tap()
      await expect(menu).toBeVisible()
      await expect(board.getByRole('dialog', { name: `Task: ${title}` })).toHaveCount(0)
      const box = (await menu.boundingBox())!
      const viewport = board.viewportSize()!
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(viewport.width)
      expect(box.y + box.height).toBeLessThanOrEqual(viewport.height)
      await board.keyboard.press('Escape')
      await expect(menu).toHaveCount(0)
      await expect(change).toBeFocused()
      await change.press('Enter')
      await expect(menu).toBeVisible()
      await menu.getByRole('button', { name: 'High priority' }).tap()
      await expect(menu).toHaveCount(0)
      await board.getByRole('button', { name: 'List view' }).tap()
      await change.tap()
      await expect(menu.getByRole('button', { name: 'High priority' })).toHaveAttribute('aria-pressed', 'true')
      await menu.getByRole('button', { name: 'Today' }).tap()
      await expect(menu).toHaveCount(0)
      await board.getByRole('button', { name: 'Calendar view' }).tap()
      await change.tap()
      await expect(menu.getByRole('button', { name: 'Today', exact: true })).toHaveAttribute('aria-pressed', 'true')
      expect((await new AxeBuilder({ page: board }).analyze()).violations).toEqual([])
      await board.keyboard.press('Escape')
      await expect(change).toBeFocused()
      await board.getByRole('button', { name: new RegExp('^' + title) }).filter({ visible: true }).tap()
      await expect(board.getByRole('dialog', { name: `Task: ${title}` })).toBeVisible()
      expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    })
  })
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`reschedule a dated task on a narrow phone (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.setViewportSize({ width: 320, height: 720 })
    await board.clock.setFixedTime(new Date(2026, 5, 10, 12))
    await board.evaluate(() => localStorage.clear())
    await board.reload()
    await board.getByText('Design onboarding empty states', { exact: true }).tap()
    const drawer = board.getByRole('dialog')
    const due = drawer.getByLabel('Due date', { exact: true })
    const quick = drawer.getByRole('button', { name: 'Quick dates', exact: true })
    await expect(due).toHaveValue('2026-06-14')
    expect((await quick.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    await quick.tap()
    const week = drawer.getByRole('button', { name: 'In a week', exact: true })
    const box = (await week.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(320)
    await week.tap()
    await expect(due).toHaveValue('2026-06-17')
    await drawer.getByRole('button', { name: 'Clear due date' }).tap()
    await expect(due).toHaveValue('')
    await expect(quick).toHaveCount(0)
    await drawer.getByRole('button', { name: 'Today', exact: true }).tap()
    await expect(due).toHaveValue('2026-06-10')
    await expect(quick).toBeVisible()
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`find blockers by notes and words in any order on a phone (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.getByText('Design onboarding empty states', { exact: true }).tap()
    const drawer = board.getByRole('dialog')
    await drawer.getByRole('button', { name: 'Waiting on: Nothing' }).tap()
    const search = drawer.getByLabel('Find a task')
    await search.fill('private guest')
    await expect(drawer.getByText('No open tasks found.')).toBeVisible() // finished tasks can't block progress
    await search.fill('monday digest')
    await expect(drawer.getByRole('button', { name: 'Weekly digest email', exact: true })).toBeVisible()
    await search.press('Enter')
    await expect(drawer.getByRole('button', { name: 'Stop waiting on Weekly digest email' })).toBeVisible()
    await drawer.getByRole('button', { name: 'Wait on another task' }).tap()
    await search.fill('page shortcuts')
    await drawer.getByRole('button', { name: 'Keyboard shortcuts for the whole board', exact: true }).tap()
    await expect(drawer.getByRole('button', { name: 'Stop waiting on Keyboard shortcuts for the whole board' })).toBeVisible()
    await expect(drawer.getByRole('button', { name: 'Stop waiting on Weekly digest email' })).toBeVisible()
    await drawer.getByRole('button', { name: 'Weekly digest email', exact: true }).tap()
    await drawer.getByRole('button', { name: 'Waiting on: Nothing' }).tap()
    await search.fill('states onboarding')
    await expect(drawer.getByText('No open tasks found.')).toBeVisible() // no cycle
    await search.press('Escape')
    await expect(drawer.getByRole('button', { name: 'Waiting on: Nothing' })).toBeFocused()
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })
}

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`availability filter (${colorScheme})`, () => {
    test.use({ colorScheme, reducedMotion: 'reduce' })
    test('phone can find waiting work without showing its hidden blocker', async ({ board }) => {
      const title = 'Design onboarding empty states'
      const blocker = 'Weekly digest email'
      await board.getByText(title, { exact: true }).tap()
      const drawer = board.getByRole('dialog')
      await drawer.getByRole('button', { name: 'Waiting on: Nothing' }).tap()
      await drawer.getByLabel('Find a task').fill('digest')
      await drawer.getByRole('button', { name: blocker, exact: true }).tap()
      await expect(drawer.getByRole('button', { name: `Stop waiting on ${blocker}` })).toBeVisible()
      await drawer.getByRole('button', { name: 'Close', exact: true }).tap()
      await board.getByRole('button', { name: /^Filter/ }).tap()
      const waiting = board.getByRole('checkbox', { name: 'Waiting', exact: true })
      await waiting.check()
      await expect(waiting).toBeChecked()
      expect((await new AxeBuilder({ page: board }).analyze()).violations).toEqual([])
      await board.getByRole('button', { name: /^Filter/ }).tap()
      await expect(board.getByRole('button', { name: 'Remove filter: Waiting' })).toBeVisible()
      await expect(board.getByText(title, { exact: true })).toBeVisible()
      await expect(board.getByText(blocker, { exact: true })).toHaveCount(0)
      await board.getByRole('button', { name: 'List view' }).tap()
      await expect(board.getByRole('button', { name: title, exact: true })).toBeVisible()
      await expect(board.getByRole('button', { name: blocker, exact: true })).toHaveCount(0)
      expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      await board.getByRole('button', { name: 'Remove filter: Waiting' }).tap()
      await expect(board.getByRole('button', { name: blocker, exact: true })).toBeVisible()
    })
  })
}

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`task search (${colorScheme})`, () => {
    test.use({ colorScheme, reducedMotion: 'reduce' })
    test('phone searches across notes and title and clears without entering details', async ({ board }) => {
      const title = 'Design onboarding empty states'
      const other = 'Weekly digest email'
      // A physical keyboard on a narrow screen can still use the search shortcut.
      await board.keyboard.press('/')
      const search = board.getByRole('combobox', { name: 'Search tasks', exact: true })
      await expect(search).toBeFocused()
      await search.fill('illustrations onboarding')
      await expect(board.getByText(title, { exact: true })).toBeVisible()
      await expect(board.getByText(other, { exact: true })).toHaveCount(0)
      const clear = board.getByRole('button', { name: 'Clear search' })
      expect((await new AxeBuilder({ page: board }).analyze()).violations).toEqual([])
      expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      await clear.tap()
      await expect(search).toHaveValue('')
      await expect(search).toBeFocused()
      await expect(board.getByText(other, { exact: true })).toBeVisible()
      await expect(board.getByRole('dialog')).toHaveCount(0)
      await expect(clear).toHaveCount(0)
    })
  })
}


for (const colorScheme of ['light', 'dark'] as const) {
  test('planning date filters stay usable on a phone (' + colorScheme + ')', async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.reload()
    expect(await board.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(colorScheme === 'dark')
    await board.getByRole('button', { name: /^Filter/ }).tap()
    const week = board.getByRole('checkbox', { name: 'Next 7 days', exact: true })
    await week.check()
    expect((await new AxeBuilder({ page: board }).analyze()).violations).toEqual([])
    await board.getByRole('button', { name: /^Filter/ }).tap()
    await expect(board.getByText('Design onboarding empty states', { exact: true })).toBeVisible()
    await expect(board.getByText('Interview five people about weekly planning', { exact: true })).toHaveCount(0)
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await board.getByRole('button', { name: 'Remove filter: Next 7 days' }).tap()
    await expect(board.getByText('Interview five people about weekly planning', { exact: true })).toBeVisible()
  })
}

test('copy a task bookmark from the phone menu', async ({ board, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await board.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  const title = 'Weekly digest email'
  const button = board.getByRole('button', { name: `Change “${title}”` }).filter({ visible: true })
  await button.tap()
  const menu = board.getByRole('dialog', { name: `Change “${title}”` })
  const copy = menu.getByRole('button', { name: 'Copy task link' })
  await expect(copy).toBeVisible()
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await copy.tap()
  await expect(board.getByText('Task link copied')).toBeVisible()
  const bookmark = await board.evaluate(() => navigator.clipboard.readText())
  expect(bookmark).toContain('#task=')
  await board.goto(bookmark)
  await expect(board.getByRole('dialog', { name: `Task: ${title}` })).toBeVisible()
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

for (const colorScheme of ['light', 'dark'] as const) {
  test('hide and show completed checklist on a phone (' + colorScheme + ')', async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.getByText('Design onboarding empty states', { exact: true }).tap()
    const list = board.getByRole('region', { name: 'Checklist' })
    await list.getByRole('button', { name: 'Hide done' }).tap()
    await expect(list.getByRole('checkbox')).toHaveCount(2)
    await expect(list.getByText('1 of 3')).toBeVisible()
    await list.getByText('Empty columns', { exact: true }).tap()
    await expect(list.getByRole('checkbox')).toHaveCount(1)
    await expect(list.getByText('2 of 3')).toBeVisible()
    await list.getByRole('button', { name: 'Show done' }).tap()
    await expect(list.getByRole('checkbox', { name: 'First-run board' })).toBeChecked()
    await expect(list.getByRole('checkbox', { name: 'Empty columns' })).toBeChecked()
    await expect(list.getByRole('checkbox', { name: 'Search with no results' })).not.toBeChecked()
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })
}

for (const colorScheme of ['light', 'dark'] as const) {
  test('copy a task summary on a phone (' + colorScheme + ')', async ({ board, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    const title = 'Design onboarding empty states'
    await board.getByRole('button', { name: `Change “${title}”` }).filter({ visible: true }).tap()
    const menu = board.getByRole('dialog', { name: `Change “${title}”` })
    const copy = menu.getByRole('button', { name: 'Copy task summary' })
    await expect(copy).toBeVisible()
    await copy.tap()
    await expect(board.getByText('Task summary copied')).toBeVisible()
    expect(await board.evaluate(() => navigator.clipboard.readText())).toContain('- [ ] Empty columns')
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })
}


for (const colorScheme of ['light', 'dark'] as const) {
  test('return to focus from the phone board (' + colorScheme + ')', async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.clock.install()
    const title = 'Design onboarding empty states'
    await board.getByText(title, { exact: true }).tap()
    await board.getByRole('button', { name: 'Focus on this task' }).tap()
    const focus = board.getByRole('dialog', { name: `Focus: ${title}` })
    await focus.getByRole('button', { name: 'Start' }).tap()
    await focus.getByRole('button', { name: 'Close', exact: true }).tap()
    // Focus launched from details returns to those details first.
    await board.getByRole('dialog', { name: `Task: ${title}` }).getByRole('button', { name: 'Close', exact: true }).tap()
    const resume = board.getByRole('button', { name: `Return to focus: ${title}` })
    await expect(resume).toBeVisible()
    await expect(resume).toContainText('25:00')
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await board.clock.runFor(60_000)
    await resume.tap()
    await expect(focus.getByRole('timer')).toHaveText('24:00')
    await focus.getByRole('button', { name: 'Close', exact: true }).tap()
    expect((await new AxeBuilder({ page: board }).analyze()).violations).toEqual([])
  })
}

test('a focus timer survives a phone refresh', async ({ board }) => {
  await board.clock.install()
  const title = 'Keyboard shortcuts for the whole board'
  await board.getByText(title, { exact: true }).tap()
  await board.getByRole('button', { name: 'Focus on this task' }).tap()
  const focus = board.getByRole('dialog', { name: `Focus: ${title}` })
  await focus.getByRole('button', { name: 'Start' }).tap()
  await expect(focus.getByRole('button', { name: 'Pause' })).toBeVisible()
  const { endsAt } = await savedFocusTimer(board)
  expect(endsAt).not.toBeNull()
  await board.clock.runFor(60_000)
  await board.reload()
  // A task detail link can still reopen on reload, so close it before using the board timer.
  await board.getByLabel('Close', { exact: true }).tap()
  const resume = board.getByRole('button', { name: `Return to focus: ${title}` })
  await expect(resume).toBeVisible()
  expect((await savedFocusTimer(board)).endsAt).toBe(endsAt)
  await expectFocusClock(board, resume, endsAt!)
  await resume.tap()
  await expectFocusClock(board, focus.getByRole('timer'), endsAt!)
  await expect(focus.getByRole('button', { name: 'Pause' })).toBeVisible()
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('tick a checklist on a card on a phone', async ({ board }) => {
  await board.getByRole('button', { name: 'Checklist 1/3' }).tap()
  const step = board.getByRole('checkbox', { name: 'Empty columns' })
  expect((await step.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  await step.tap()
  await expect(step).toBeChecked()
  await expect(board.getByRole('dialog')).toHaveCount(0)
})

for (const colorScheme of ['light', 'dark'] as const) {
  test('unlabelled and unassigned filters work on an empty-label board (' + colorScheme + ')', async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    // A synthetic board with no labels or people still has useful triage filters.
    await board.evaluate(() => {
      const store = JSON.parse(localStorage.getItem('stride-demo')!)
      store.labels = []
      store.members = []
      for (const task of store.tasks) { task.label_ids = []; task.assignee_ids = [] }
      localStorage.setItem('stride-demo', JSON.stringify(store))
    })
    await board.reload()
    await expect(board.getByText('Weekly digest email', { exact: true })).toBeVisible()
    await board.getByRole('button', { name: /^Filter/ }).tap()
    const noLabel = board.getByRole('checkbox', { name: 'No label', exact: true })
    const nobody = board.getByRole('checkbox', { name: 'Nobody', exact: true })
    await noLabel.tap()
    await nobody.tap()
    await expect(noLabel).toBeChecked()
    await expect(nobody).toBeChecked()
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await board.keyboard.press('Escape')
    await expect(board.getByRole('button', { name: 'Remove filter: No label' })).toBeVisible()
    await expect(board.getByRole('button', { name: 'Remove filter: Nobody assigned' })).toBeVisible()
    await board.getByRole('button', { name: 'Remove filter: No label' }).tap()
    await expect(board.getByRole('button', { name: 'Remove filter: No label' })).toHaveCount(0)
  })
}

for (const colorScheme of ['light', 'dark'] as const) {
  test('reorder checklist steps on a phone (' + colorScheme + ')', async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.getByText('Design onboarding empty states', { exact: true }).tap()
    const list = board.getByRole('region', { name: 'Checklist' })
    const reorder = list.getByRole('button', { name: 'Reorder checklist' })
    await reorder.tap()
    const move = list.getByRole('button', { name: 'Move down “First-run board”' })
    expect((await move.boundingBox())?.width).toBeGreaterThanOrEqual(44)
    await move.tap()
    await expect(list.getByRole('checkbox').nth(1)).toHaveAccessibleName('First-run board')
    await list.getByRole('button', { name: 'Hide done' }).tap()
    await list.getByRole('button', { name: 'Move up “Search with no results”' }).tap()
    await list.getByRole('button', { name: 'Show done' }).tap()
    await expect(list.getByRole('checkbox').nth(0)).toHaveAccessibleName('Search with no results')
    await expect(list.getByRole('checkbox').nth(1)).toBeChecked()
    await expect(list.getByRole('checkbox').nth(2)).toHaveAccessibleName('Empty columns')
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await reorder.tap()
    await expect(reorder).toHaveAttribute('aria-pressed', 'false')
    await board.reload()
    await expect(list.getByRole('checkbox').nth(0)).toHaveAccessibleName('Search with no results')
    await expect(list.getByRole('checkbox').nth(1)).toBeChecked()
  })
}


for (const colorScheme of ['light', 'dark'] as const) {
  test('paste checklist steps on a phone (' + colorScheme + ')', async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.getByText('Design onboarding empty states', { exact: true }).tap()
    const list = board.getByRole('region', { name: 'Checklist' })
    const add = list.getByLabel('New checklist item')
    await add.tap()
    await add.evaluate(input => {
      const data = new DataTransfer()
      data.setData('text/plain', '- [x] Review calls\n• Call back\nCall back')
      input.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
    })
    await expect(list.getByRole('checkbox')).toHaveCount(6)
    await expect(list.getByRole('checkbox', { name: 'Review calls' })).toBeChecked()
    await expect(list.getByRole('checkbox', { name: 'Call back' })).toHaveCount(2)
    await expect(add).toHaveValue('')
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await list.getByText('Call back', { exact: true }).first().tap()
    await board.reload()
    await expect(list.getByRole('checkbox', { name: 'Review calls' })).toBeChecked()
    await expect(list.getByRole('checkbox', { name: 'Call back' }).first()).toBeChecked()
    await expect(list.getByRole('checkbox', { name: 'Call back' }).last()).not.toBeChecked()
  })
}


for (const colorScheme of ['light', 'dark'] as const) {
  test(`select a visible list group on a phone (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.getByRole('button', { name: 'List view' }).tap()
    await board.getByRole('button', { name: 'Select', exact: true }).tap()
    const bar = board.getByRole('group', { name: 'Selected tasks' })
    const todo = board.getByRole('region', { name: 'To Do' })
    const pick = todo.getByRole('checkbox', { name: 'Select group: To Do' })
    await pick.tap()
    await expect(bar.getByRole('status')).toHaveText('3 selected')
    await expect(todo.getByRole('listitem').first().getByRole('checkbox')).toBeChecked()
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await todo.getByRole('button', { name: /^To Do/ }).tap()
    await expect(pick).toHaveCount(0)
    await expect(bar.getByRole('status')).toHaveText('Select tasks')
    await todo.getByRole('button', { name: /^To Do/ }).tap()
    await expect(pick).not.toBeChecked()
    await pick.tap()
    await bar.getByRole('button', { name: 'Due date' }).tap()
    await bar.getByRole('button', { name: 'Tomorrow', exact: true }).tap()
    await expect(board.getByText(/3 tasks due/)).toBeVisible()
    await board.reload()
    await expect(todo.getByTitle(/Due tomorrow/i)).toHaveCount(3)
  })
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`move a card to the column edge with the phone menu (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    const title = 'Interview five people about weekly planning'
    const change = board.getByRole('button', { name: `Change “${title}”` }).filter({ visible: true })
    const menu = board.getByRole('dialog', { name: `Change “${title}”` })
    const cards = column(board, 'To Do').locator('[data-task]')
    await change.tap()
    await menu.getByRole('button', { name: 'Move to top of column' }).tap()
    await expect(cards).toHaveText([/Interview five/, /Design onboarding/, /Let people/])
    await expect(change).toBeFocused()
    await board.reload()
    await expect(cards).toHaveText([/Interview five/, /Design onboarding/, /Let people/])
    await change.tap()
    await expect(menu.getByRole('button', { name: 'Move to top of column' })).toHaveCount(0)
    const box = (await menu.boundingBox())!
    const screen = board.viewportSize()!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(screen.width)
    expect(box.y + box.height).toBeLessThanOrEqual(screen.height)
    await menu.getByRole('button', { name: 'Move to bottom of column' }).tap()
    await expect(cards).toHaveText([/Design onboarding/, /Let people/, /Interview five/])
    await board.getByRole('button', { name: 'Undo' }).first().tap()
    await expect(cards).toHaveText([/Interview five/, /Design onboarding/, /Let people/])
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`checklist progress filters fit and update on a phone (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    const filter = board.getByRole('button', { name: /^Filter/ })
    const design = 'Design onboarding empty states'
    await filter.tap()
    await board.getByRole('checkbox', { name: 'Open steps', exact: true }).check()
    await filter.tap()
    await expect(board.locator('[data-task]')).toHaveCount(2)
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await board.getByText(design, { exact: true }).tap()
    const drawer = board.getByRole('dialog')
    const checklist = drawer.getByRole('region', { name: 'Checklist' })
    await checklist.getByText('Empty columns', { exact: true }).tap()
    await checklist.getByText('Search with no results', { exact: true }).tap()
    await expect(checklist.getByText('3 of 3', { exact: true })).toBeVisible()
    await drawer.getByRole('button', { name: 'Close', exact: true }).tap()
    await expect(board.locator('[data-task]')).toHaveCount(1)
    await expect(board.getByText(design, { exact: true })).toHaveCount(0)
    await board.getByRole('button', { name: 'Remove filter: Open steps' }).tap()
    await filter.tap()
    await board.getByRole('checkbox', { name: 'All checked', exact: true }).check()
    await board.getByRole('checkbox', { name: 'No checklist', exact: true }).check()
    await filter.tap()
    await board.getByRole('button', { name: 'List view' }).tap()
    await expect(board.locator('li[data-task]')).toHaveCount(7)
    await board.getByRole('button', { name: 'Remove filter: All checked' }).tap()
    await expect(board.locator('li[data-task]')).toHaveCount(6)
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`shift several open dates from the phone list (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.getByRole('button', { name: 'List view' }).tap()
    await board.getByRole('button', { name: 'Select', exact: true }).tap()
    const titles = ['Design onboarding empty states', 'Interview five people about weekly planning', 'Let people reorder labels']
    for (const title of titles) await board.getByText(title, { exact: true }).tap()
    const bar = board.getByRole('group', { name: 'Selected tasks' })
    const csv = async () => {
      const [download] = await Promise.all([board.waitForEvent('download'), bar.getByRole('button', { name: 'Export CSV', exact: true }).tap()])
      return readFile(await download.path(), 'utf8')
    }
    const dates = (value: string) => titles.map(title => {
      const line = value.split('\r\n').find(row => row.startsWith(`"${title}","`))!
      return line.split('","')[3]
    })
    const before = dates(await csv())
    expect(before[2]).toBe('')
    await bar.getByRole('button', { name: 'Due date' }).tap()
    const shift = bar.getByRole('group', { name: 'Shift open due dates' })
    await expect(shift).toBeVisible()
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await shift.getByRole('button', { name: '1 day later', exact: true }).tap()
    await expect(board.getByText('2 tasks shifted 1 day later', { exact: true })).toBeVisible()
    const after = dates(await csv())
    expect(after).toEqual(before.map(d => d ? new Date(Date.parse(d + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10) : ''))
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await board.keyboard.press('ControlOrMeta+z')
    expect(dates(await csv())).toEqual(before)
  })
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`add a task to a list status group on a phone (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.getByRole('button', { name: 'List view' }).tap()
    const doing = board.getByRole('region', { name: 'In Progress' })
    const add = doing.getByRole('button', { name: 'Add task to In Progress' })
    await add.tap()
    const modal = board.getByRole('dialog', { name: 'Create task' })
    await modal.getByRole('textbox', { name: 'Task title' }).fill('Finish review notes')
    await modal.getByRole('button', { name: 'Create task' }).tap()
    await expect(doing.getByRole('button', { name: 'Finish review notes', exact: true })).toBeVisible()
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await board.reload()
    await expect(doing.getByRole('button', { name: 'Finish review notes', exact: true })).toBeVisible()
  })
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`fold and unfold all list groups on a phone (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.getByRole('button', { name: 'List view' }).tap()
    const rows = board.locator('li[data-task]')
    const collapse = board.getByRole('button', { name: 'Collapse all groups' })
    const expand = board.getByRole('button', { name: 'Expand all groups' })
    await expect(rows).toHaveCount(8)
    await collapse.tap()
    await expect(rows).toHaveCount(0)
    await expect(expand).toBeVisible()
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await expand.tap()
    await expect(rows).toHaveCount(8)
    await expect(collapse).toBeVisible()
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await board.getByLabel('Group by').selectOption('none')
    await expect(rows).toHaveCount(8)
    await expect(board.getByRole('button', { name: /all groups/ })).toHaveCount(0)
  })
}

test('catch up fits a phone and works by touch', async ({ board }) => {
  await board.getByRole('button', { name: 'Catch up' }).tap()
  const dialog = board.getByRole('dialog', { name: 'Catch up' })
  await expect(dialog.getByText('1 left')).toBeVisible()
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await dialog.getByRole('button', { name: 'Tomorrow' }).tap()
  await expect(dialog.getByText('All caught up.')).toBeVisible()
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`Escape discards task edits without saving (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    const original = 'Design onboarding empty states'
    await board.getByText(original, { exact: true }).tap()
    const panel = board.getByRole('dialog')
    const title = panel.getByLabel('Task title')
    const description = panel.getByLabel('Add a description…')
    const originalDescription = await description.inputValue()
    await title.fill('Cancelled title')
    await title.press('Escape')
    await expect(panel).toBeVisible()
    await expect(title).toHaveValue(original)
    await description.fill('Discard these notes\n- [ ] Discarded checklist step')
    await description.press('Escape')
    await expect(description).toHaveValue(originalDescription)
    await expect(panel.getByText('Discarded checklist step')).toHaveCount(0)
    await board.reload()
    await expect(title).toHaveValue(original)
    await expect(description).toHaveValue(originalDescription)
    await expect(panel.getByText('Discarded checklist step')).toHaveCount(0)
    await expect(panel.getByText('renamed this to')).toHaveCount(0)
    // A later normal edit still saves.
    await title.fill('Kept title')
    await title.press('Enter')
    await expect(panel.getByText('“Kept title”', { exact: true })).toBeVisible()
    await description.fill('Kept notes')
    await description.press('ControlOrMeta+Enter')
    await board.reload()
    await expect(title).toHaveValue('Kept title')
    await expect(description).toHaveValue('Kept notes')
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })
}

test('links in a description and checklist can be opened', async ({ board }) => {
  await card(board, 'Design onboarding empty states').click()
  const panel = board.getByRole('dialog')
  const links = panel.getByRole('list', { name: 'Links' })
  await expect(links).toHaveCount(0)
  await panel.getByLabel('Add a description…').fill('Copy ideas: https://www.example.com/ideas/ and https://example.org/' + 'long'.repeat(40))
  const step = panel.getByLabel('New checklist item')
  await step.fill('Read https://example.com/guide')
  await step.press('Enter')

  await expect(links.getByRole('link')).toHaveCount(2)
  const link = links.getByRole('link', { name: 'example.com/ideas', exact: true })
  await expect(link).toHaveAttribute('href', 'https://www.example.com/ideas/')
  await expect(link).toHaveAttribute('rel', /noopener/)
  await expect(panel.getByRole('link', { name: 'https://example.com/guide' })).toHaveAttribute('target', '_blank')

  // The words beside a link still tick the step.
  const box = panel.getByRole('checkbox', { name: 'Read https://example.com/guide' })
  await panel.getByText('Read https').click({ position: { x: 4, y: 8 } })
  await expect(box).toBeChecked()
  expect(await panel.evaluate((el) => [...el.querySelectorAll('div')].every((d) => d.scrollWidth <= d.clientWidth + 1 || getComputedStyle(d).overflowX !== 'auto'))).toBe(true)
  await expect(new AxeBuilder({ page: board }).include('[role=dialog]').analyze().then((r) => r.violations)).resolves.toEqual([])
})

test('misleading addresses stay plain text in notes, checklists and comments', async ({ board }) => {
  await card(board, 'Design onboarding empty states').click()
  const panel = board.getByRole('dialog')
  const misleading = 'https://docs.example@other.example/a'
  const credentials = 'https://name:secret@example.com/'
  const ambiguous = 'https://example.com\\path'
  const safe = 'https://example.com/path/@name'
  await panel.getByLabel('Add a description…').fill(`See ${misleading} and ${safe}`)
  const step = panel.getByLabel('New checklist item')
  await step.fill(`Check ${credentials} and ${safe}`)
  await step.press('Enter')
  await panel.getByLabel('Comment', { exact: true }).fill(`Note ${ambiguous} and ${safe}`)
  await board.keyboard.press('ControlOrMeta+Enter')
  await expect(panel.getByRole('list', { name: 'Links' }).getByRole('link')).toHaveCount(1)
  await expect(panel.getByRole('link', { name: safe, exact: true })).toHaveCount(2)
  for (const address of [misleading, credentials, ambiguous]) {
    await expect(panel.getByRole('link', { name: address, exact: true })).toHaveCount(0)
    await expect(panel.locator('a').filter({ hasText: address })).toHaveCount(0)
  }
  await expect(panel.getByLabel('Add a description…')).toHaveValue(`See ${misleading} and ${safe}`)
  await expect(panel.getByRole('checkbox', { name: `Check ${credentials} and ${safe}` })).toBeVisible()
  await expect(panel.getByText(`Note ${ambiguous} and ${safe}`, { exact: true })).toBeVisible()
  await board.reload()
  await expect(panel.getByRole('list', { name: 'Links' }).getByRole('link')).toHaveCount(1)
  await expect(panel.getByRole('link', { name: safe, exact: true })).toHaveCount(2)
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('select several cards from the task menu', async ({ board }) => {
  await board.getByLabel('Change “Design onboarding empty states”').tap()
  await board.getByRole('button', { name: 'Select', exact: true }).tap()
  const bar = board.getByRole('group', { name: 'Selected tasks' })
  await expect(bar.getByRole('status')).toHaveText('1 selected')
  await board.getByRole('checkbox', { name: 'Let people reorder labels', exact: true }).tap()
  await expect(bar.getByRole('status')).toHaveText('2 selected')
  await expect(board.getByRole('dialog')).toHaveCount(0)
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await bar.getByRole('button', { name: 'Priority' }).tap()
  await bar.getByRole('button', { name: 'High' }).tap()
  await bar.getByRole('button', { name: 'Done', exact: true }).tap()
  await expect(column(board, 'To Do').getByLabel('High priority')).toHaveCount(2)
})
