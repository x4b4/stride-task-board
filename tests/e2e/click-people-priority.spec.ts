import { clickPeopleAndPriority } from './click-people-priority-cases'
import { card, expect, test } from './helpers'

const TASK = 'Design onboarding empty states'

clickPeopleAndPriority('click')

test('the list does the same, and stays plain while selecting', async ({ board }) => {
  await board.getByRole('button', { name: 'List view' }).click()
  const row = board.getByRole('listitem').filter({ hasText: TASK })
  await row.getByRole('button', { name: /Change priority/ }).press('Enter')
  await board.keyboard.press('ArrowDown')
  await board.keyboard.press('Enter')
  await expect(board.getByRole('dialog')).toHaveCount(0)
  await row.getByRole('button', { name: /Change people/ }).click()
  await board.getByRole('dialog').getByRole('button', { name: 'Mia Lopez' }).click()
  // Nobody is left to click, so focus goes to the task.
  await board.keyboard.press('Escape')
  await expect(row.getByRole('button', { name: /Change people/ })).toHaveCount(0)
  await expect(row.getByRole('button', { name: TASK, exact: true })).toBeFocused()
  await board.getByRole('button', { name: 'Select', exact: true }).click()
  await expect(board.getByRole('button', { name: /Change (people|priority)/ })).toHaveCount(0)
})

test('a card can still be dragged by its picture', async ({ board }) => {
  const from = await card(board, TASK).getByRole('button', { name: /Change people/ }).boundingBox()
  const to = await board.getByLabel('In Review column', { exact: true }).boundingBox()
  await board.mouse.move(from!.x + 10, from!.y + 8)
  await board.mouse.down()
  await board.mouse.move(from!.x + 60, from!.y + 30, { steps: 5 })
  await board.mouse.move(to!.x + to!.width / 2, to!.y + 200, { steps: 12 })
  await board.mouse.up()
  await expect(board.getByLabel('In Review column', { exact: true }).getByText(TASK)).toBeVisible()
  await expect(board.getByRole('dialog')).toHaveCount(0)
})
