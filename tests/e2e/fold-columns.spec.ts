import AxeBuilder from '@axe-core/playwright'
import { card, column, expect, test } from './helpers'

const strip = (board: Parameters<typeof column>[0], name: string) => column(board, name).locator('[data-fold-column][aria-expanded=false]')

test('a column folds away, stays folded after a reload and opens for a search', async ({ board }) => {
  await column(board, 'Done').getByRole('button', { name: 'Done', exact: true }).click()
  await expect(strip(board, 'Done')).toBeFocused()
  await expect(strip(board, 'Done')).toHaveAccessibleName('Done 2 tasks')
  await expect(column(board, 'Done').getByRole('group')).toHaveCount(0)
  expect((await column(board, 'Done').boundingBox())!.width).toBeLessThan(60)

  await board.reload()
  await expect(strip(board, 'Done')).toBeVisible()

  await board.getByRole('combobox', { name: 'Search tasks', exact: true }).fill('logo')
  await expect(card(board, 'Pick a name and draw the logo')).toBeVisible()
  await board.getByRole('combobox', { name: 'Search tasks', exact: true }).fill('')
  await expect(strip(board, 'Done')).toBeVisible()

  await strip(board, 'Done').press('Enter')
  await expect(column(board, 'Done').getByRole('button', { name: 'Done', exact: true })).toBeFocused()
  await expect(column(board, 'Done').getByRole('group')).toHaveCount(2)
})

test('cards can be dropped on a folded column', async ({ board }) => {
  await column(board, 'In Review').getByRole('button', { name: 'In Review', exact: true }).click()
  const from = (await card(board, 'Let people reorder labels').boundingBox())!
  const to = (await strip(board, 'In Review').boundingBox())!
  await board.mouse.move(from.x + 40, from.y + 12)
  await board.mouse.down()
  await board.mouse.move(to.x + 20, to.y + 200, { steps: 12 })
  await board.mouse.move(to.x + 24, to.y + 210, { steps: 4 })
  await board.mouse.up()
  await expect(strip(board, 'In Review')).toHaveAccessibleName('In Review 2 tasks')
  await strip(board, 'In Review').click()
  await expect(column(board, 'In Review').getByRole('group').first()).toContainText('Let people reorder labels')
})

test('the keyboard can carry a card into and past a folded column', async ({ board }) => {
  await column(board, 'In Progress').getByRole('button', { name: 'In Progress', exact: true }).click()
  const task = 'Interview five people about weekly planning'
  await card(board, task).focus()
  await board.keyboard.press('Space')
  const live = board.locator('[id^=DndLiveRegion]')
  await expect(live).toHaveText(/^To Do, position 2/)
  await board.keyboard.press('ArrowRight')
  await expect(live).toHaveText('In Progress.')
  await board.keyboard.press('ArrowRight')
  await expect(live).toHaveText(/^In Review, position/)
  await board.keyboard.press('ArrowLeft')
  await expect(live).toHaveText('In Progress.')
  await board.keyboard.press('Space')
  await expect(strip(board, 'In Progress')).toHaveAccessibleName('In Progress 3 tasks')
})

test('selecting all leaves folded columns alone', async ({ board }) => {
  await column(board, 'Done').getByRole('button', { name: 'Done', exact: true }).click()
  await card(board, 'Weekly digest email').focus()
  await board.keyboard.press('x')
  await board.getByRole('checkbox', { name: 'Select all' }).check()
  await expect(board.getByText('6 selected')).toBeVisible()
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`folded columns are accessible (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    for (const name of ['To Do', 'In Progress', 'In Review', 'Done']) await column(board, name).getByRole('button', { name, exact: true }).click()
    expect((await new AxeBuilder({ page: board }).analyze()).violations).toEqual([])
  })
}
