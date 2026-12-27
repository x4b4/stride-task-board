import AxeBuilder from '@axe-core/playwright'
import { card, expect, test } from './helpers'
import { quotedSearch } from './quoted-search-cases'
import { searchFilterParity } from './search-filter-parity-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme })
    test('a filter can be chosen from the search box', async ({ board }) => {
      const search = board.getByRole('combobox', { name: 'Search tasks', exact: true })
      const options = board.getByRole('listbox', { name: 'Filters' }).getByRole('option')
      await board.keyboard.press('/')
      await board.keyboard.type('mia')
      await expect(options).toHaveText([/Mia Lopez/])
      await board.getByRole('listbox', { name: 'Filters' }).evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
      expect((await new AxeBuilder({ page: board }).analyze()).violations).toEqual([])
      // Enter alone leaves a plain search as it is.
      await board.keyboard.press('Enter')
      await expect(search).toHaveValue('mia')
      await board.keyboard.press('ArrowDown')
      await board.keyboard.press('Enter')
      await expect(search).toHaveValue('')
      await expect(search).toBeFocused()
      await expect(board.getByRole('button', { name: 'Remove filter: Mia Lopez' })).toBeVisible()
      await expect(card(board, 'Let people reorder labels')).toHaveCount(0)

      await board.keyboard.type('over')
      await options.filter({ hasText: 'Overdue' }).click()
      await expect(board.getByRole('button', { name: 'Remove filter: Overdue' })).toBeVisible()
      await expect(search).toBeFocused()
    })
  })
}

test('@, # and ! filter while the rest is still searched', async ({ board }) => {
  const search = board.getByRole('combobox', { name: 'Search tasks', exact: true })
  await search.pressSequentially('safari #bu')
  // Half a label isn't searched for, so the task stays.
  await expect(card(board, 'Fix drag flicker in Safari')).toBeVisible()
  await expect(search).toHaveValue('safari #bu')
  await search.press('Enter')
  await expect(search).toHaveValue('safari ')
  await search.pressSequentially('!high ')
  await expect(search).toHaveValue('safari ')
  await expect(board.getByRole('button', { name: 'Remove filter: High' })).toBeVisible()
  await expect(board.getByRole('button', { name: 'Remove filter: Bug' })).toBeVisible()
  await expect(card(board, 'Fix drag flicker in Safari')).toBeVisible()
  await expect(card(board, 'Weekly digest email')).toHaveCount(0)
  await search.press('Escape')
  await expect(search).toHaveValue('')
  await expect(board.getByRole('listbox', { name: 'Filters' })).toHaveCount(0)
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`quoted search filters identify exact names (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await quotedSearch(board, false)
  })
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`checklist and time filters can be chosen from search (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await searchFilterParity(board, false)
  })
}
