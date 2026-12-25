import { card, expect, test } from './helpers'

const TITLE = 'Weekly digest email'

test('the focus timer books a chime for when it ends, unless it is turned off', async ({ board }) => {
  await board.evaluate(() => {
    const seen = window as unknown as { rings: number[] }
    seen.rings = []
    const { start } = OscillatorNode.prototype
    OscillatorNode.prototype.start = function (at = 0) {
      seen.rings.push(at - this.context.currentTime)
      start.call(this, at)
    }
  })
  const rings = () => board.evaluate(() => (window as unknown as { rings: number[] }).rings)
  await card(board, TITLE).focus()
  await board.keyboard.press('f')
  const focus = board.getByRole('dialog', { name: `Focus: ${TITLE}` })
  const chime = focus.getByRole('button', { name: 'Chime when time’s up' })
  await expect(chime).toHaveAttribute('aria-pressed', 'true')

  await chime.click()
  await focus.getByRole('button', { name: 'Start' }).click()
  await expect(focus.getByRole('button', { name: 'Pause' })).toBeVisible()
  expect(await rings()).toEqual([])
  await chime.click()
  await expect.poll(async () => (await rings()).length).toBe(4)
  const first = (await rings())[0]
  expect(first).toBeGreaterThan(24.5 * 60)
  expect(first).toBeLessThanOrEqual(25 * 60)

  await chime.click()
  await board.reload()
  await board.getByRole('button', { name: `Return to focus: ${TITLE}` }).click()
  await expect(chime).toHaveAttribute('aria-pressed', 'false')
})
