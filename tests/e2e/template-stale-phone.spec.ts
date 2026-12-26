import { expect, test } from './helpers'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`template undo leaves a newer saved list intact on a narrow phone (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.setViewportSize({ width: 320, height: 650 })
    const put = (text: string) => board.evaluate((text) => localStorage.setItem('stride-list-templates', JSON.stringify([{name:'Weekend',text}])), text)
    await put('Original list')
    await board.getByRole('button', { name: /sidebar|menu/i }).first().tap()
    await board.getByRole('button', { name: 'Board options' }).tap()
    await board.getByRole('button', { name: 'Add a list of tasks' }).tap()
    const dialog = board.getByRole('dialog', { name: 'Add a list of tasks' })
    await dialog.getByRole('button', { name: 'Remove template: Weekend' }).tap()
    await expect(dialog.getByRole('button', { name: 'Weekend', exact: true })).toHaveCount(0)
    await put('Saved after deletion')
    await board.getByRole('button', { name: 'Undo' }).tap()
    const result = await board.evaluate(() => JSON.parse(localStorage.getItem('stride-list-templates') ?? '[]'))
    expect(result).toEqual([{name:'Weekend',text:'Saved after deletion'}])
    await dialog.getByRole('button', { name: 'Weekend', exact: true }).tap()
    await expect(dialog.getByLabel('Your list')).toHaveValue('Saved after deletion')
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })
}
