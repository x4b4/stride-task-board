import AxeBuilder from '@axe-core/playwright'
import { card, expect, test, undo } from './helpers'

const TITLE = 'Weekly digest email'

test('focused time is added to the task, once, however the timer ends', async ({ board }) => {
  await board.clock.install()
  const focus = board.getByRole('dialog', { name: `Focus: ${TITLE}` })
  const open = async () => {
    await card(board, TITLE).focus()
    await board.keyboard.press('f')
  }
  await open()
  await focus.getByRole('button', { name: 'Start' }).click()
  await board.clock.runFor(10 * 60_000)
  await focus.getByRole('button', { name: 'Pause' }).click()
  await expect(focus.getByText('10m spent')).toBeVisible()

  // Runs out with the task closed.
  await focus.getByRole('button', { name: 'Start' }).click()
  await board.keyboard.press('Escape')
  await board.clock.runFor(20 * 60_000)
  await board.getByRole('button', { name: `Return to focus: ${TITLE}` }).click()
  await expect(focus.getByText('25m spent')).toBeVisible()

  // Dismissed part-way, then finished from the board part-way.
  await focus.getByRole('button', { name: 'Start' }).click()
  await board.keyboard.press('Escape')
  await board.clock.runFor(5 * 60_000)
  await board.getByRole('button', { name: 'Dismiss focus timer' }).click()
  await open()
  await expect(focus.getByText('30m spent')).toBeVisible()
  await focus.getByRole('button', { name: 'Start' }).click()
  await board.keyboard.press('Escape')
  await board.clock.runFor(5 * 60_000)
  await card(board, TITLE).getByRole('button', { name: /done/i }).click()
  await board.clock.runFor(1000)
  await undo(board)

  await card(board, TITLE).click()
  const drawer = board.getByRole('dialog', { name: `Task: ${TITLE}` })
  await drawer.getByRole('button', { name: '35m spent' }).click()
  await board.getByLabel('Type a time').fill('1h')
  await board.keyboard.press('Enter')
  await drawer.getByRole('button', { name: '1h spent' }).click()
  await board.getByRole('button', { name: 'Clear', exact: true }).click()
  await expect(drawer.getByRole('button', { name: / spent$/ })).toHaveCount(0)
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`time spent shows beside time needed, and past it (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    const title = 'Fix drag flicker in Safari'
    await expect(card(board, title)).toContainText('40m / 1h 30m')
    await card(board, title).click()
    await board.getByRole('button', { name: '40m spent' }).click()
    await board.getByRole('button', { name: '2h', exact: true }).click()
    expect((await new AxeBuilder({ page: board }).analyze()).violations).toEqual([])
    await board.getByRole('button', { name: 'Focus on this task' }).click()
    await expect(board.getByText('2h of 1h 30m spent')).toBeVisible()
    expect((await new AxeBuilder({ page: board }).analyze()).violations).toEqual([])
  })
}
