import { expect, test } from './helpers'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`board selection workload fits a small phone (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.setViewportSize({ width: 320, height: 720 })
    await board.getByLabel('Change “Design onboarding empty states”').tap()
    await board.getByRole('button', { name: 'Select', exact: true }).tap()
    const bar = board.getByRole('group', { name: 'Selected tasks' })
    const total = bar.getByRole('img', { name: /estimated for/ })
    await expect(total).toHaveText('3h est.')
    await board.getByRole('checkbox', { name: 'Let people reorder labels', exact: true }).tap()
    await expect(total).toHaveText('3h+ est.')
    await board.getByRole('checkbox', { name: 'Design onboarding empty states', exact: true }).tap()
    await expect(total).toHaveCount(0)
    await expect(bar.getByRole('status')).toHaveText('1 selected')
    await bar.getByRole('checkbox', { name: 'Select all' }).check()
    await expect(total).toHaveAccessibleName('4h 30m estimated for 2 of 6 open tasks; more time not estimated')
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await bar.getByRole('button', { name: 'Done', exact: true }).tap()
    await expect(bar).toHaveCount(0)
  })
}
