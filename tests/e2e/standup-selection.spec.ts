import { expect, test } from './helpers'
import { completeAndFilter, filteredWaiting, finishedOnly, startSelection } from './standup-selection-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme })
    test('a filtered stand-up keeps blockers but hides outside titles', async ({ board }) => filteredWaiting(board))
    test('a finished-only selection can start a stand-up', async ({ board }) => finishedOnly(board))
  })
}

test('a failed finished-only history can be retried, not reported as empty', async ({ board }) => {
  await completeAndFilter(board)
  const original = await board.evaluate(() => {
    const raw = localStorage.getItem('stride-demo')!
    const data = JSON.parse(raw)
    data.activity = null
    localStorage.setItem('stride-demo', JSON.stringify(data))
    return raw
  })
  const dialog = await startSelection(board)
  await expect(dialog.getByRole('alert')).toContainText('Couldn’t load finished tasks.')
  await expect(dialog.getByText('Nothing to talk about.')).toHaveCount(0)
  await board.evaluate((raw) => localStorage.setItem('stride-demo', raw), original)
  await dialog.getByRole('button', { name: 'Try again' }).press('Enter')
  await expect(dialog.getByRole('heading', { level: 2 })).toHaveText('Leo Park')
  await expect(dialog.locator('section').filter({ hasText: 'Done since' })).toContainText('Fix drag flicker in Safari')
})

test('a completed-only stand-up is also available by keyboard', async ({ board }) => {
  await completeAndFilter(board)
  await board.keyboard.press('ControlOrMeta+k')
  const search = board.getByRole('combobox', { name: 'Search tasks and actions' })
  await search.fill('stand-up')
  await expect(board.getByRole('option', { name: 'Stand-up, one person at a time' })).toBeVisible()
  await search.press('Enter')
  const dialog = board.getByRole('dialog', { name: 'Stand-up' })
  await expect(dialog.getByRole('heading', { level: 2 })).toHaveText('Leo Park')
  await expect(dialog.locator('section').filter({ hasText: 'Done since' })).toContainText('Fix drag flicker in Safari')
  await board.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
})

test('a mixed selection names only the matching blocker and counts the other', async ({ board }) => {
  // All data belongs to this disposable synthetic demo browser context.
  await board.evaluate(() => {
    const raw = localStorage.getItem('stride-demo')!
    const data = JSON.parse(raw)
    const waiting = data.tasks.find((t: { title: string }) => t.title === 'Let people reorder labels')
    const inside = data.tasks.find((t: { title: string }) => t.title === 'Design onboarding empty states')
    const outside = data.tasks.find((t: { title: string }) => t.title === 'Fix drag flicker in Safari')
    inside.title = 'Review reorder labels requirements'
    waiting.description = `Waiting on #${inside.id}, #${outside.id}`
    localStorage.setItem('stride-demo', JSON.stringify(data))
  })
  await board.reload()
  await board.getByLabel('Search tasks').filter({ visible: true }).fill('reorder labels')
  const dialog = await startSelection(board)
  await dialog.getByRole('button', { name: 'Nobody' }).click()
  const waiting = dialog.locator('section').filter({ has: board.getByRole('heading', { name: 'Waiting', exact: true }) })
  await expect(waiting).toContainText('on Review reorder labels requirements, 1 task outside selection')
  await expect(dialog.getByText('Fix drag flicker in Safari', { exact: false })).toHaveCount(0)
})
