import { expect, test } from './helpers'
import { createWithLowPriority, drawerPriorityFits } from './priority-fit-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`priority choices fit a 320px keyboard viewport (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.setViewportSize({ width: 320, height: 650 })
    await createWithLowPriority(board, false)
    await drawerPriorityFits(board, false)
  })
  test(`priority choices stay on one row on desktop (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.keyboard.press('c')
    const group = board.getByRole('dialog', { name: 'Create task' }).getByRole('radiogroup', { name: 'Priority' })
    const boxes = await Promise.all((await group.getByRole('radio').all()).map((radio) => radio.boundingBox()))
    expect(new Set(boxes.map((box) => box!.y)).size).toBe(1)
  })
}
