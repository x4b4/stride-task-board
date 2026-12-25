import { deflateRawSync } from 'node:zlib'
import AxeBuilder from '@axe-core/playwright'
import { card, column, expect, test } from './helpers'

test('selected tasks travel to someone else’s board in a link', async ({ board, browser }) => {
  await board.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await card(board, 'Fix drag flicker in Safari').click({ modifiers: ['ControlOrMeta'] })
  await board.getByRole('checkbox', { name: /Design onboarding empty states/ }).click()
  await board.getByRole('button', { name: 'Share' }).click()
  await expect(board.getByText('Anyone who opens it can add a copy of these 2 tasks.')).toBeVisible()
  const link = await board.evaluate(() => navigator.clipboard.readText())

  const context = await browser.newContext()
  const theirs = await context.newPage()
  await theirs.goto(link)
  const dialog = theirs.getByRole('dialog', { name: 'Shared with you' })
  await expect(dialog.getByRole('listitem').filter({ hasText: 'Fix drag flicker in Safari' })).toContainText('Leo Park')
  await expect(dialog.getByRole('textbox')).toHaveCount(0)
  expect((await new AxeBuilder({ page: theirs }).include('[role=dialog]').analyze()).violations).toEqual([])
  await dialog.getByRole('button', { name: 'Add 2 tasks' }).click()
  await expect(dialog).toBeHidden()
  await expect(card(theirs, 'Fix drag flicker in Safari')).toHaveCount(2)
  await expect(column(theirs, 'In Progress').getByRole('group').first()).toContainText('Fix drag flicker in Safari')
  // A reload doesn't offer them again.
  await theirs.reload()
  await expect(card(theirs, 'Fix drag flicker in Safari')).toHaveCount(2)
  await expect(dialog).toBeHidden()
  // Opened in a tab that already shows the board.
  await theirs.goto(link)
  await expect(dialog).toBeVisible()
  await theirs.keyboard.press('Escape')
  await theirs.goto(link.slice(0, -30))
  await expect(theirs.getByText('That link is damaged')).toBeVisible()
  await context.close()
})

test('an invalid compressed task share leaves the board intact', async ({ board }) => {
  const url = new URL(board.url())
  url.hash = 'add=' + deflateRawSync(',').toString('base64url')
  await board.goto(url.href)
  await expect(board.getByText('That link is damaged')).toBeVisible()
  await expect(board.getByRole('dialog', { name: 'Shared with you' })).toHaveCount(0)
  await expect(board.locator('[data-task]')).toHaveCount(8)
  expect(new URL(board.url()).hash).toBe('')
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`share link can be copied by hand when the clipboard is blocked (${colorScheme})`, async ({ board, browser }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.evaluate(() => {
      Object.defineProperty(navigator.clipboard, 'write', { value: () => Promise.reject(new DOMException('Blocked for this test', 'NotAllowedError')) })
    })
    const title = 'Fix drag flicker in Safari'
    await card(board, title).press('x')
    const share = board.getByRole('button', { name: 'Share' })
    await share.press('Enter')
    const dialog = board.getByRole('dialog', { name: 'Share link' })
    const box = dialog.getByRole('textbox', { name: 'Share link' })
    await expect(box).toBeFocused()
    await expect(box).toHaveAttribute('readonly', '')
    await expect(dialog.getByText(/Anyone who opens it can add a copy of this task/)).toBeVisible()
    expect(await box.evaluate((el: HTMLTextAreaElement) => [el.selectionStart, el.selectionEnd])).toEqual([0, (await box.inputValue()).length])
    const link = await box.inputValue()
    expect(new URL(link).hash).toMatch(/^#add=[\w-]+$/)
    expect((await new AxeBuilder({ page: board }).include('[role=dialog]').analyze()).violations).toEqual([])
    await box.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(share).toBeFocused()
    await expect(board.getByText('1 selected')).toBeVisible()
    await expect(board.locator('[data-task]')).toHaveCount(8)

    const context = await browser.newContext()
    try {
      const theirs = await context.newPage()
      await theirs.goto(link)
      const preview = theirs.getByRole('dialog', { name: 'Shared with you' })
      await expect(preview.getByRole('list', { name: 'Tasks to add' }).locator(':scope > li')).toHaveCount(1)
      await expect(preview.getByRole('list', { name: 'Tasks to add' }).locator(':scope > li').first()).toContainText(title)
      await preview.getByRole('button', { name: 'Add 1 task' }).click()
      await expect(card(theirs, title)).toHaveCount(2)
    } finally {
      await context.close()
    }
  })
}

test('an oversized link with no clipboard is declined without opening a manual link', async ({ board }) => {
  await board.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('stride-demo')!)
    for (const [i, title] of ['Fix drag flicker in Safari', 'Design onboarding empty states'].entries()) {
      const task = data.tasks.find((t: { title: string }) => t.title === title)
      task.description = Array.from({ length: 5000 }, (_, j) => String.fromCharCode(0x4e00 + ((j * 7919 + i * 5563) % 20000))).join('')
    }
    localStorage.setItem('stride-demo', JSON.stringify(data))
  })
  await board.reload()
  await board.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { value: undefined }) })
  await card(board, 'Fix drag flicker in Safari').press('x')
  await board.getByRole('checkbox', { name: /Design onboarding empty states/ }).click()
  await board.getByRole('button', { name: 'Share' }).click()
  await expect(board.getByText('That’s too much for one link. Select fewer tasks.')).toBeVisible()
  await expect(board.getByRole('dialog', { name: 'Share link' })).toHaveCount(0)
})
