import { expect, test } from './helpers'

test('group totals and bars fit a small phone, even while selecting', async ({ board }) => {
  await board.setViewportSize({ width: 320, height: 720 })
  await board.getByRole('button', { name: 'List view' }).tap()
  await board.getByLabel('Group by').selectOption('person')
  const mia = board.getByRole('region', { name: 'Mia Lopez', exact: true })
  const fits = async () => {
    const [name, total, bar] = await Promise.all([mia.getByRole('heading'), mia.getByRole('img', { name: /estimated for/ }), mia.locator('[data-workload]')].map(async (part) => (await part.boundingBox())!))
    expect(name.x + name.width).toBeLessThanOrEqual(total.x + 1)
    expect(total.x + total.width).toBeLessThanOrEqual(bar.x + 1)
    expect(bar.x + bar.width).toBeLessThanOrEqual(320)
    expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
  await fits()
  await board.getByRole('button', { name: 'Select', exact: true }).tap()
  await fits()
})
