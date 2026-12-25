import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './helpers'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`plan for me dates every undated task, with one undo (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.clock.setFixedTime(new Date(2026, 5, 10, 9)) // a Wednesday
    await board.evaluate(() => localStorage.clear())
    await board.reload()
    const add = board.getByRole('button', { name: 'Quick add' }).first()
    await add.click()
    for (const title of ['Write the plan ~2h', 'Book the room ~1h !high', 'Print handouts ~2h']) {
      await board.keyboard.type(title)
      await board.keyboard.press('Enter')
    }
    await board.keyboard.press('Escape')
    await board.getByRole('button', { name: 'Calendar view' }).click()
    await board.getByRole('button', { name: 'Next month' }).click()
    const tray = board.getByRole('region', { name: 'No due date' })
    await expect(tray.getByRole('listitem')).toHaveCount(4)
    await tray.getByRole('button', { name: 'Plan for me' }).press('Enter')
    const choices = board.getByRole('group', { name: 'Most work per person a day' })
    await expect(choices.getByRole('button', { name: '2h', exact: true })).toBeFocused()
    expect((await new AxeBuilder({ page: board }).include('main').withTags(['wcag2a', 'wcag2aa']).analyze()).violations).toEqual([])
    await choices.getByRole('button', { name: '4h', exact: true }).press('Enter')

    await expect(board.getByText('4 tasks planned, Today to Tomorrow')).toBeVisible()
    await expect(tray).toHaveCount(0)
    await expect(board.getByRole('heading', { name: 'June 2026' })).toBeFocused()
    const day = (n: number) => board.locator(`[data-day="2026-06-${n}"]`)
    await expect(day(10).getByRole('button', { name: /^Book the room/ })).toBeVisible()
    await expect(day(11).getByRole('button', { name: /^Write the plan/ })).toBeVisible() // no room left on the 10th
    await board.getByRole('button', { name: 'Undo' }).first().click()
    await expect(tray.getByRole('listitem')).toHaveCount(4)
  })
}

test('plan for me leaves tasks hidden by a search alone', async ({ board }) => {
  await board.getByRole('button', { name: 'Quick add' }).first().click()
  await board.keyboard.type('Water the plants')
  await board.keyboard.press('Enter')
  await board.keyboard.press('Escape')
  await board.getByRole('button', { name: 'Calendar view' }).click()
  const search = board.getByLabel('Search tasks').filter({ visible: true })
  await search.fill('plants')
  await board.getByRole('button', { name: 'Plan for me' }).filter({ visible: true }).click()
  await board.getByRole('button', { name: '2h', exact: true }).click()
  await expect(board.getByText(/^1 task planned, /)).toBeVisible()
  await search.fill('')
  await expect(board.getByRole('region', { name: 'No due date' }).getByRole('listitem')).toHaveText([/Let people reorder labels/])
})
