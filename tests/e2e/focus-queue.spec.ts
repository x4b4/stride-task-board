import { card, column, expect, test } from './helpers'

const FIRST = 'Fix drag flicker in Safari'
const SECOND = 'Keyboard shortcuts for the whole board'
const THIRD = 'Let people reorder labels'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`focus goes through the selected tasks one after another (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.getByRole('button', { name: 'List view' }).press('Enter')
    await board.getByRole('button', { name: 'Select', exact: true }).press('Enter')
    const bar = board.getByRole('group', { name: 'Selected tasks' })
    const start = bar.getByRole('button', { name: 'Focus', exact: true })
    await expect(start).toBeDisabled()
    // A finished task can be ticked, but there is nothing left to focus on in it.
    await board.getByRole('checkbox', { name: 'Pick a name and draw the logo', exact: true }).press('Space')
    await expect(start).toBeDisabled()
    for (const title of [FIRST, SECOND, THIRD]) await board.getByRole('checkbox', { name: title, exact: true }).press('Space')
    await start.press('Enter')

    const focus = board.getByRole('dialog', { name: /^Focus: / })
    const order: string[] = []
    for (const at of [1, 2, 3]) {
      await expect(focus.getByText(`${at} of 3`, { exact: true })).toBeVisible()
      const title = await focus.getByRole('heading').innerText()
      order.push(title)
      await expect(focus.getByRole('button', { name: 'Start' })).toBeFocused()
      if (title === FIRST) {
        await expect(focus.getByRole('timer')).toHaveText('90:00')
        await expect(focus.getByRole('button', { name: '1h 30m' })).toHaveAttribute('aria-pressed', 'true')
      } else await expect(focus.getByRole('timer')).toHaveText('25:00')
      const next = focus.getByRole('button', { name: /^Next: / })
      if (at === 1) {
        // Moving on ends this timer instead of leaving it running out of sight.
        await focus.getByRole('button', { name: 'Start' }).click()
        await next.click()
      } else if (at === 2) await focus.getByRole('button', { name: 'Mark done' }).click()
      else {
        await expect(next).toHaveCount(0)
        expect(await board.evaluate(() => sessionStorage.getItem('stride-focus-session'))).toBeNull()
        await focus.getByRole('button', { name: 'Mark done' }).click()
      }
    }
    await expect(focus).toHaveCount(0)
    expect([...order].sort()).toEqual([FIRST, SECOND, THIRD].sort())
    await bar.getByRole('button', { name: 'Done', exact: true }).click()
    await board.getByRole('button', { name: 'Board view' }).click()
    await expect(column(board, 'Done').getByText(order[1], { exact: true })).toBeVisible()
    await expect(column(board, 'Done').getByText(order[0], { exact: true })).toHaveCount(0)

    // One task on its own is just that.
    await card(board, order[0]).focus()
    await board.keyboard.press('f')
    await expect(focus).toBeVisible()
    await expect(focus.getByText(/ of 3$/)).toHaveCount(0)
    await expect(focus.getByRole('button', { name: /^Next: / })).toHaveCount(0)
  })
}
