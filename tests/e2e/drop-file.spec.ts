import { card, expect, test } from './helpers'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`a dropped file wins over its companion text without importing the path (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    const filename = 'task-export.csv'
    const text = 'Title,Status\nCopied from the file,In Progress'
    const path = '/Users/example/Documents/task-export.csv'
    const drop = async (name: string) => board.evaluate(({ filename, text, path }) => {
      const data = new DataTransfer()
      data.setData('text/plain', path)
      data.items.add(new File([text], filename))
      const main = document.querySelector('main')!
      return ['dragover', 'drop'].map((type) => main.dispatchEvent(new DragEvent(type, { dataTransfer: data, bubbles: true, cancelable: true })))
    }, { filename: name, text, path })
    expect(await drop(filename)).toEqual([false, false])
    const dialog = board.getByRole('dialog', { name: 'Add a list of tasks' })
    await expect(dialog.getByLabel('Your list')).toHaveValue(text)
    await expect(dialog.getByRole('list', { name: 'Tasks to add' })).toContainText('Copied from the file')
    await expect(dialog.getByRole('list', { name: 'Tasks to add' })).not.toContainText(path)
    await expect(card(board, 'Copied from the file')).toHaveCount(0)
    await dialog.getByRole('button', { name: 'Add 1 task' }).press('Enter')
    await expect(card(board, 'Copied from the file')).toBeVisible()
    await expect(card(board, path)).toHaveCount(0)
    await expect(dialog).toHaveCount(0)
    expect(await drop('photo.png')).toEqual([false, false])
    await expect(board.getByText('Use a Trello, CSV or text file.')).toBeVisible()
    await expect(dialog).toHaveCount(0)
    await expect(card(board, path)).toHaveCount(0)
  })
}
