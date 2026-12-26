import AxeBuilder from '@axe-core/playwright'
import type { Locator, Page } from '@playwright/test'
import { expect, test, undo } from './helpers'

const cell = (page: Page, person: string, day: string) => page.locator(`[data-person-day="${person}, ${day}"]`)

async function openPeople(board: Page) {
  await board.clock.setFixedTime(new Date(2026, 5, 10, 12)) // a Wednesday
  await board.evaluate(() => localStorage.clear())
  await board.reload()
  await board.getByRole('button', { name: 'Calendar view' }).click()
  await board.getByRole('button', { name: 'People', exact: true }).click()
}

async function drag(page: Page, title: string, from: Locator, to: Locator) {
  const a = (await from.getByRole('button', { name: new RegExp(`^${title}`) }).filter({ visible: true }).boundingBox())!
  const b = (await to.boundingBox())!
  await page.mouse.move(a.x + a.width / 2, a.y + 10)
  await page.mouse.down()
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 10 })
  await page.mouse.up()
}

test('drag a task to another person and day, with one undo', async ({ board }) => {
  await openPeople(board)
  const title = 'Fix drag flicker in Safari'
  const [leo, mia] = [cell(board, 'Leo Park', '2026-06-09'), cell(board, 'Mia Lopez', '2026-06-12')]
  await expect(leo).toContainText(title)
  await expect(leo.getByRole('img')).toHaveText('1.5h est.')

  await drag(board, title, leo, mia)
  await expect(mia).toContainText(title)
  await expect(leo).not.toContainText(title)
  await expect(board.getByText('Moved to Mia Lopez, Jun 12')).toBeVisible()
  await expect(board.getByRole('dialog')).toHaveCount(0) // dragging doesn't open the task
  await undo(board)
  await expect(leo).toContainText(title)

  // A task with no date gets both.
  const undated = 'Let people reorder labels'
  await drag(board, undated, board.getByRole('region', { name: 'No due date' }), mia)
  await expect(mia).toContainText(undated)
  await expect(board.getByRole('region', { name: 'No due date' })).toHaveCount(0)

  // The choice outlives a reload.
  await board.reload()
  await expect(mia).toContainText(undated)
})

test('a full day turns red, + fills in the person, and search leaves people out', async ({ board }) => {
  await openPeople(board)
  const day = cell(board, 'Ava Chen', '2026-06-08')
  await day.getByRole('button', { name: 'New task due June 8, Ava Chen' }).click()
  const dialog = board.getByRole('dialog', { name: 'Create task' })
  await dialog.getByLabel('Task title').fill('Write the launch plan')
  await dialog.getByRole('button', { name: 'Time needed: Not set' }).click()
  await board.getByLabel(/^Type a time/).fill('9h')
  await board.keyboard.press('Enter')
  await dialog.getByRole('button', { name: /^Create task/ }).click()
  await expect(day).toContainText('Write the launch plan')
  await expect(day.getByRole('img', { name: 'Over 8h: 9h estimated for 1 of 1 open task' })).toHaveClass(/text-danger/)

  await board.getByLabel('Search tasks').filter({ visible: true }).fill('launch plan')
  await expect(board.getByRole('rowheader')).toHaveText([/Ava Chen/])
  await board.getByLabel('Search tasks').filter({ visible: true }).fill('nothing like this')
  await expect(board.getByRole('cell', { name: 'No matching tasks.' })).toBeVisible()
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the week by person is accessible (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await openPeople(board)
    const { violations } = await new AxeBuilder({ page: board }).analyze()
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([])
  })
}
