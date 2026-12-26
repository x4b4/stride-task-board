import AxeBuilder from '@axe-core/playwright'
import { card, expect, test } from './helpers'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the task map shows what waits on what (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await card(board, 'Weekly digest email').press('Enter')
    const drawer = board.getByRole('dialog', { name: 'Weekly digest email' })
    await expect(drawer.getByRole('button', { name: 'Map' })).toHaveCount(0)
    await drawer.getByRole('button', { name: 'Waiting on: Nothing' }).click()
    await drawer.getByLabel('Find a task').fill('reorder labels')
    await board.keyboard.press('Enter')
    await drawer.getByRole('button', { name: 'Map' }).click()

    const map = board.getByRole('dialog', { name: 'Task map' })
    await expect(map.getByRole('listitem')).toHaveText([/^Fix drag flicker in Safari.*Holds up 2/, /^Let people reorder labels.*Holds up 1.*waiting on Fix drag flicker/, /^Weekly digest email/])
    await expect(map.locator('[aria-current]')).toHaveText(/Weekly digest email/)
    expect((await new AxeBuilder({ page: board }).include('[role="dialog"]').withTags(['wcag2a', 'wcag2aa']).analyze()).violations).toEqual([])

    // Closing goes back to the task; choosing another opens it.
    await board.keyboard.press('Escape')
    await expect(drawer).toBeVisible()
    await drawer.getByRole('button', { name: 'Map' }).click()
    await map.getByRole('button', { name: /^Fix drag flicker/ }).press('Enter')
    await expect(map).toHaveCount(0)
    await expect(board.getByRole('dialog', { name: 'Fix drag flicker in Safari' })).toBeVisible()
    await board.keyboard.press('Escape')
    await expect(board.getByRole('dialog')).toHaveCount(0)
  })
}

test('the task map is offered only while something waits', async ({ board }) => {
  const options = board.getByRole('button', { name: 'Board options' })
  await options.click()
  await board.getByRole('button', { name: 'Task map' }).click()
  await expect(board.getByRole('dialog', { name: 'Task map' }).getByRole('listitem')).toHaveCount(2)
  await board.keyboard.press('Escape')
  await board.getByRole('button', { name: 'Mark “Fix drag flicker in Safari” as done' }).click()
  await options.click()
  await expect(board.getByRole('button', { name: 'Print tasks' })).toBeVisible()
  await expect(board.getByRole('button', { name: 'Task map' })).toHaveCount(0)
})
