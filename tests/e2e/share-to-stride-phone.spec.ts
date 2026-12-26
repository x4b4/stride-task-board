import { expect, test } from './helpers'
import { shareTo } from './share-to-stride'

test('several shared lines open the list window on a phone', async ({ board }) => {
  await shareTo(board, { text: 'Milk\nEggs tomorrow' })
  const list = board.getByRole('dialog')
  await expect(list.getByRole('textbox').first()).toHaveValue('Milk\nEggs tomorrow')
  await expect(list.getByRole('button', { name: /Add 2 tasks/ })).toBeVisible()
})
