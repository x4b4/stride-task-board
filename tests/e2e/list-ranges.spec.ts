import { expect, test } from './helpers'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`keyboard range selection follows the visible list (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.getByRole('button', { name: 'List view' }).click()
    await board.getByRole('button', { name: 'Select', exact: true }).click()
    const bar = board.getByRole('group', { name: 'Selected tasks' })
    const tick = (title: string) => board.getByRole('checkbox', { name: title, exact: true })
    const first = tick('Design onboarding empty states')
    const second = tick('Interview five people about weekly planning')
    const third = tick('Let people reorder labels')
    const next = tick('Fix drag flicker in Safari')

    await first.press('Space')
    await expect(first).toBeChecked()
    await board.keyboard.press('ArrowDown')
    await expect(second).toBeFocused()
    await board.keyboard.press('ArrowDown')
    await expect(third).toBeFocused()
    await board.keyboard.press('Shift+Space')
    await expect(first).toBeChecked()
    await expect(second).toBeChecked()
    await expect(third).toBeChecked()
    await expect(bar.getByRole('status')).toHaveText('3 selected')
    await expect(third).toBeFocused()

    await board.keyboard.press('ArrowDown')
    await expect(next).toBeFocused()
    await board.keyboard.press('Shift+Space')
    await expect(bar.getByRole('status')).toHaveText('4 selected')
    await first.press('Shift+Space')
    await expect(bar.getByRole('status')).toHaveText('Select tasks')

    await first.press('Space')
    // A sort or fold clears the range anchor, not the visible selections.
    await board.getByLabel('Sort by').selectOption('title')
    await third.press('Shift+Space')
    await expect(bar.getByRole('status')).toHaveText('2 selected')
    await expect(second).not.toBeChecked()
    await board.getByRole('region', { name: 'To Do' }).getByRole('button', { name: /^To Do/ }).click()
    await expect(bar.getByRole('status')).toHaveText('Select tasks')
    await next.press('Shift+Space')
    await expect(bar.getByRole('status')).toHaveText('1 selected')
    await expect(next).toBeChecked()
    await expect(board.getByRole('dialog')).toHaveCount(0)
    await board.keyboard.press('Escape')
    await expect(board.getByRole('button', { name: 'Select', exact: true })).toBeFocused()
  })
}

test('a keyboard range across duplicated people rows counts tasks once', async ({ board }) => {
  await board.getByRole('button', { name: 'List view' }).click()
  await board.getByLabel('Group by').selectOption('person')
  await board.getByRole('button', { name: 'Select', exact: true }).click()
  const bar = board.getByRole('group', { name: 'Selected tasks' })
  const rows = board.locator('li input[type=checkbox][aria-keyshortcuts]')
  const titles = await rows.evaluateAll((boxes) => boxes.map((box) => (box as HTMLInputElement).labels?.[0]?.textContent?.trim() ?? ''))
  const repeats = titles.reduce<number[]>((indices, title, index) => title === 'Keyboard shortcuts for the whole board' ? [...indices, index] : indices, [])
  expect(repeats).toHaveLength(2)
  const [start, end] = repeats
  await rows.nth(start).press('Space')
  // Both copies are selected; start the range at the neighboring row instead.
  await expect(rows.nth(end)).toBeChecked()
  await rows.nth(start).press('Space')
  // Choose a range that contains both duplicates and ends on an unchecked row.
  const from = Math.max(0, start - 1)
  const to = Math.min(titles.length - 1, end + 1)
  expect(from).toBeLessThan(to)
  await rows.nth(from).press('Space')
  if (titles[from] === titles[to]) throw new Error('The fixture must end on a different task')
  await rows.nth(to).press('Shift+Space')
  const unique = new Set(titles.slice(from, to + 1)).size
  await expect(bar.getByRole('status')).toHaveText(`${unique} selected`)
  await expect(rows.nth(start)).toBeChecked()
  await expect(rows.nth(end)).toBeChecked()
})
