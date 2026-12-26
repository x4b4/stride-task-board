import AxeBuilder from '@axe-core/playwright'
import { expect, test } from './helpers'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`copy blocked task link and summary by hand on a narrow phone (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.setViewportSize({ width: 320, height: 650 })
    const title = 'Design onboarding empty states'
    const url = new URL(board.url())
    url.search = '?demo&unrelated=private'
    await board.goto(url.href)
    await board.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw new Error('Denied') } } })
    })
    const opener = board.getByRole('button', { name: `Change “${title}”` }).filter({ visible: true })
    const before = await board.evaluate(() => localStorage.getItem('stride-demo'))
    let link = ''
    for (const kind of ['link', 'summary'] as const) {
      await opener.tap()
      const menu = board.getByRole('dialog', { name: `Change “${title}”` })
      await menu.getByRole('button', { name: `Copy task ${kind}` }).tap()
      const dialog = board.getByRole('dialog', { name: `Task ${kind}` })
      const box = dialog.getByLabel(`Task ${kind}`)
      await expect(menu).toHaveCount(0)
      await expect(box).toBeFocused()
      const text = await box.inputValue()
      if (kind === 'link') {
        link = text
        expect(new URL(text).search).toBe('?demo')
        expect(new URL(text).hash).toMatch(/^#task=.+/)
      } else {
        expect(text).toContain(title)
        expect(text).toContain('- [ ] Empty columns')
      }
      await dialog.getByRole('button', { name: 'Select text' }).tap()
      await expect(box).toBeFocused()
      expect(await box.evaluate((el: HTMLTextAreaElement) => [el.selectionStart, el.selectionEnd])).toEqual([0, text.length])
      expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
      expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      expect((await new AxeBuilder({ page: board }).include('[aria-modal=true]').analyze()).violations).toEqual([])
      await dialog.getByRole('button', { name: 'Done' }).tap()
      await expect(dialog).toHaveCount(0)
      await expect(opener).toBeFocused()
      expect(board.url()).toBe(url.href)
    }
    expect(await board.evaluate(() => localStorage.getItem('stride-demo'))).toBe(before)
    await board.goto(link)
    await expect(board.getByRole('dialog', { name: `Task: ${title}` })).toBeVisible()
  })
}
