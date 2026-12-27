import { card, column, expect, test } from './helpers'

const tab = (board: import('@playwright/test').Page, name: string) => board.getByRole('navigation', { name: 'Columns' }).getByRole('button', { name })

test('tapping a column name above the board goes to that column', async ({ board }) => {
  await expect(tab(board, 'To Do 3 tasks')).toHaveAttribute('aria-current', 'true')
  await expect(column(board, 'Done')).not.toBeInViewport()

  for (const [name, count] of [['Done', '2 tasks'], ['In Progress', '2 tasks'], ['In Review', '1 task']]) {
    await tab(board, `${name} ${count}`).tap()
    await expect(column(board, name)).toBeInViewport({ ratio: 0.9 })
    await expect(tab(board, name)).toHaveAttribute('aria-current', 'true')
    await expect(board.getByRole('navigation', { name: 'Columns' }).locator('[aria-current]')).toHaveCount(1)
  }
})

test('swiping the board moves the mark', async ({ board }) => {
  await column(board, 'In Review').evaluate((el) => el.scrollIntoView({ inline: 'start' }))
  await expect(tab(board, 'In Review')).toHaveAttribute('aria-current', 'true')
  await expect(tab(board, 'To Do')).not.toHaveAttribute('aria-current')
})

test('the counts follow changes and searches', async ({ board }) => {
  await card(board, 'Let people reorder labels').getByRole('button', { name: /done/i }).first().tap()
  await expect(tab(board, 'To Do 2 tasks')).toBeVisible()
  await expect(tab(board, 'Done 3 tasks')).toBeVisible()
  await board.getByRole('combobox', { name: 'Search tasks' }).fill('digest')
  await expect(tab(board, 'To Do 0 tasks')).toBeVisible()
  await tab(board, 'In Review 1 task').tap()
  await expect(card(board, 'Weekly digest email')).toBeInViewport()
})

test('a folded column opens when its name is tapped', async ({ board }) => {
  await tab(board, 'In Review').tap()
  await column(board, 'In Review').getByRole('button', { name: 'In Review', exact: true }).tap()
  await expect(tab(board, 'In Review')).not.toHaveAttribute('aria-current')
  await tab(board, 'In Review').tap()
  await expect(card(board, 'Weekly digest email')).toBeInViewport()
  await expect(tab(board, 'In Review')).toHaveAttribute('aria-current', 'true')
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`every column name fits a narrow phone (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme })
    for (const width of [320, 360, 430]) {
      await board.setViewportSize({ width, height: 740 })
      const nav = board.getByRole('navigation', { name: 'Columns' })
      expect(await nav.evaluate((el) => el.scrollWidth <= el.clientWidth && document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      for (const button of await nav.getByRole('button').all()) {
        expect(await button.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
        await expect(button).toBeInViewport({ ratio: 1 })
      }
    }
  })
}
