import { expect, test } from './helpers'

for (const width of [320, 390, 640, 768, 1024, 1160, 1168, 1280, 1440]) {
  test(`the header fits a ${width}px window`, async ({ board }) => {
    await board.setViewportSize({ width, height: 800 })
    const parts = [
      board.getByRole('button', { name: 'Catch up' }),
      board.getByRole('button', { name: 'What now?' }),
      board.getByLabel('Search tasks').filter({ visible: true }),
      board.getByRole('button', { name: 'Calendar view' }).filter({ visible: true }),
      board.getByRole('button', { name: 'Filter', exact: true }),
      board.getByRole('button', { name: /^New task/ }),
    ]
    const boxes = []
    for (const part of parts) {
      await expect(part).toBeInViewport({ ratio: 1 })
      boxes.push((await part.boundingBox())!)
    }
    // Catch up and What now? share a line, and nothing covers anything else.
    expect(boxes[0].y).toBe(boxes[1].y)
    for (const [i, a] of boxes.entries())
      for (const b of boxes.slice(i + 1))
        expect(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y).toBe(true)
  })
}

test('filters open over the board in a small window', async ({ board }) => {
  await board.setViewportSize({ width: 768, height: 800 })
  await board.getByRole('button', { name: 'Filter', exact: true }).click()
  await board.getByRole('checkbox', { name: 'In Review' }).click()
  await expect(board.getByText('Fix drag flicker in Safari')).toHaveCount(0)
  await expect(board.getByText('Weekly digest email')).toBeVisible()
})

test('every board option can be reached on a short screen', async ({ board }) => {
  await board.setViewportSize({ width: 700, height: 375 })
  await board.getByRole('button', { name: 'Open menu' }).click()
  await board.getByRole('button', { name: 'Board options' }).click()
  for (const name of ['Stand-up', 'Keyboard shortcuts']) {
    const option = board.getByRole('button', { name, exact: true })
    await option.scrollIntoViewIfNeeded()
    await expect(option).toBeInViewport({ ratio: 1 })
  }
})
