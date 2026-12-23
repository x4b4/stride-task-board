import { expect, test } from './helpers'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the Stride mark is visible in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await page.goto('/')
    await expect(page.getByText('Weekly digest email')).toBeVisible()
    const logo = page.locator('aside:visible svg[viewBox="0 0 120 120"]')
    await expect(logo).toBeVisible()
    await expect(logo).toHaveAttribute('aria-hidden', 'true')
    await expect(logo.locator('rect')).toHaveAttribute('fill', '#07133f')
    await expect(logo.locator('path').first()).toHaveAttribute('d', 'M24 46h53M24 68h25')
    await expect(logo.locator('path').last()).toHaveAttribute('d', 'm67 68 11 11 25-28')
    await expect(logo.locator('path').last()).toHaveAttribute('stroke', '#0794f6')
  })
}

test('the favicon and install icons are served by the built app', async ({ board }) => {
  const resource = (href: string) => board.request.get(new URL(href, board.url()).toString())
  const favicon = await resource((await board.locator('link[rel="icon"]').getAttribute('href'))!)
  expect(favicon.ok()).toBe(true)
  expect(await favicon.text()).toContain('m67 68 11 11 25-28')
  const manifest = await resource((await board.locator('link[rel="manifest"]').getAttribute('href'))!)
  expect(manifest.ok()).toBe(true)
  const icons = (await manifest.json()).icons as { src: string; sizes: string; type: string }[]
  for (const size of [192, 512]) {
    const entry = icons.find(icon => icon.sizes === `${size}x${size}` && icon.type === 'image/png')
    expect(entry).toBeDefined()
    const response = await board.request.get(new URL(entry!.src, manifest.url()).toString())
    expect(response.ok()).toBe(true)
    const png = await response.body()
    expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
    expect(png.readUInt32BE(16)).toBe(size)
    expect(png.readUInt32BE(20)).toBe(size)
  }
})
