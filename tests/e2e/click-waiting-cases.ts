import AxeBuilder from '@axe-core/playwright'
import { card, expect, test } from './helpers'

const TASK = 'Let people reorder labels', BLOCKER = 'Fix drag flicker in Safari'

export function clickWaiting(press: 'click' | 'tap') {
  test('see what a task waits on from its card, and open it', async ({ board }) => {
    const mark = card(board, TASK).getByRole('button', { name: 'Waiting. Show what it waits on' })
    await mark[press]()
    const menu = board.getByRole('dialog', { name: `“${TASK}” waits on` })
    await expect(menu.getByRole('button')).toHaveCount(1)
    expect((await new AxeBuilder({ page: board }).analyze()).violations).toEqual([])
    await board.keyboard.press('Escape')
    await expect(mark).toBeFocused()
    await mark[press]()
    await menu.getByRole('button', { name: BLOCKER })[press]()
    await expect(menu).toHaveCount(0)
    await expect(board.getByRole('dialog', { name: BLOCKER })).toBeVisible()
    await board.keyboard.press('Escape')
    await expect(board.getByRole('dialog')).toHaveCount(0)
    await expect(mark).toBeFocused()
  })
}
