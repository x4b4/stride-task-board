import { readFile } from 'node:fs/promises'
import { card, expect, test } from './helpers'

/** Runs on desktop and on a phone. */
export function unsavedCases() {
  test('a full browser says changes aren’t saved, keeps them and backs them up', async ({ board: page }) => {
    const notice = page.getByRole('alert').filter({ hasText: 'isn’t saving your changes' })
    await expect(notice).toHaveCount(0)
    await page.evaluate(() => {
      const real = Storage.prototype.setItem
      Storage.prototype.setItem = function (key, value) {
        if (key === 'stride-demo' && !('room' in window)) throw new DOMException('Full', 'QuotaExceededError')
        real.call(this, key, value)
      }
    })
    for (const title of ['Weekly digest email', 'Fix drag flicker in Safari']) {
      await card(page, title).focus()
      await page.keyboard.press('r')
      await page.keyboard.type(' edited')
      await page.keyboard.press('Enter')
      await expect(card(page, `${title} edited`)).toBeVisible()
    }
    await expect(notice).toBeVisible()
    // The first change is still there after the second.
    await expect(card(page, 'Weekly digest email edited')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)

    const saving = page.waitForEvent('download')
    await notice.getByRole('button', { name: 'Save a backup' }).click()
    expect(await readFile(await (await saving).path(), 'utf8')).toContain('Weekly digest email edited')

    await page.evaluate(() => Object.assign(window, { room: true }))
    await card(page, 'Weekly digest email edited').focus()
    await page.keyboard.press('r')
    await page.keyboard.type(' again')
    await page.keyboard.press('Enter')
    await expect(notice).toHaveCount(0)
    await page.reload()
    await expect(card(page, 'Weekly digest email edited again')).toBeVisible()
    await expect(card(page, 'Fix drag flicker in Safari edited')).toBeVisible()
  })
}
