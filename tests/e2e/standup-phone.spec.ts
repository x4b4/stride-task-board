import { expect, test } from './helpers'

test('a stand-up fits a narrow phone', async ({ board }) => {
  await board.emulateMedia({ reducedMotion: 'reduce' })
  await board.setViewportSize({ width: 320, height: 650 })
  await board.getByRole('button', { name: 'Open menu' }).tap()
  await board.getByRole('button', { name: 'Board options' }).tap()
  await board.getByRole('button', { name: 'Stand-up' }).tap()
  const dialog = board.getByRole('dialog', { name: 'Stand-up' })
  for (const name of ['Ava Chen', 'Leo Park', 'Mia Lopez', 'Nobody']) {
    await expect(dialog.getByRole('heading', { level: 2 })).toHaveText(name)
    expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
    const next = dialog.getByRole('button', { name: name === 'Nobody' ? 'Finish' : 'Next' })
    await expect(next).toBeInViewport({ ratio: 1 })
    await next.tap()
  }
  await expect(dialog).toHaveCount(0)
})
