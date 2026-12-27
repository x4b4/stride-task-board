import { expect, test } from './helpers'
import { quotedSearch } from './quoted-search-cases'
import { searchFilterParity } from './search-filter-parity-cases'

test('filters offered in search fit a phone and can be tapped', async ({ board }) => {
  await board.getByRole('combobox', { name: 'Search tasks', exact: true }).fill('@')
  const list = board.getByRole('listbox', { name: 'Filters' })
  // Full size only once it has popped in.
  await list.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
  const box = (await list.boundingBox())!
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(board.viewportSize()!.width)
  const option = list.getByRole('option', { name: /Mia Lopez/ })
  expect((await option.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  await option.tap()
  await expect(board.getByRole('button', { name: 'Remove filter: Mia Lopez' })).toBeVisible()
  await expect(list).toHaveCount(0)
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`quoted search filters identify exact names (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await quotedSearch(board, true)
  })
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`checklist and time filters can be chosen from search (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await searchFilterParity(board, true)
  })
}
