import { card, expect, test } from './helpers'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`clipboard spreadsheet text still wins over a picture on a narrow phone (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.setViewportSize({ width: 320, height: 650 })
    const text = 'Title,Status\nCopy from spreadsheet,To Do'
    const accepted = await board.evaluate((text) => {
      const data = new DataTransfer()
      data.setData('text/plain', text)
      data.items.add(new File(['fake-image'], 'cells.png', { type: 'image/png' }))
      return document.querySelector('main')!.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
    }, text)
    expect(accepted).toBe(false)
    const list = board.getByRole('dialog', { name: 'Add a list of tasks' })
    await expect(list.getByLabel('Your list')).toHaveValue(text)
    await expect(list.getByRole('list', { name: 'Tasks to add' })).toContainText('Copy from spreadsheet')
    await expect(card(board, 'Copy from spreadsheet')).toHaveCount(0)
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await list.getByRole('button', { name: 'Add 1 task' }).tap()
    await expect(card(board, 'Copy from spreadsheet')).toBeVisible()
    await expect(list).toHaveCount(0)
  })
}
