import AxeBuilder from '@axe-core/playwright'
import { card, expect, test } from './helpers'

const TASK = 'Design onboarding empty states', BUG = 'Fix drag flicker in Safari'

export function clickPeopleAndPriority(press: 'click' | 'tap') {
  test('change who has a task from its picture', async ({ board }) => {
    const people = card(board, TASK).getByRole('button', { name: /Change people/ })
    await people[press]()
    const menu = board.getByRole('dialog', { name: `Change “${TASK}”` })
    await expect(menu.getByRole('button', { name: 'Mia Lopez' })).toHaveAttribute('aria-pressed', 'true')
    expect((await new AxeBuilder({ page: board }).analyze()).violations).toEqual([])
    // It stays open to pick several.
    await menu.getByRole('button', { name: 'Ava Chen' })[press]()
    await menu.getByRole('button', { name: 'Mia Lopez' })[press]()
    await expect(people).toHaveAccessibleName('Assigned to Ava Chen Change people')
    await board.keyboard.press('Escape')
    await expect(menu).toHaveCount(0)
    await expect(people).toBeFocused()
  })

  test('change the priority from its bars, with undo', async ({ board }) => {
    const bars = card(board, BUG).getByRole('button', { name: /Change priority/ })
    await expect(bars).toHaveAccessibleName('High priority Change priority')
    await bars[press]()
    const menu = board.getByRole('dialog', { name: `Change “${BUG}”` })
    // Only the priorities, not the whole menu.
    await expect(menu.getByRole('button')).toHaveCount(3)
    for (const name of ['High', 'Normal', 'Low']) await expect(menu.getByRole('button', { name, exact: true })).toBeVisible()
    await menu.getByRole('button', { name: 'Low' })[press]()
    await expect(menu).toHaveCount(0)
    await expect(bars).toHaveAccessibleName('Low priority Change priority')
    await expect(bars).toBeFocused()
    await board.keyboard.press('Control+z')
    await expect(bars).toHaveAccessibleName('High priority Change priority')
  })
}
