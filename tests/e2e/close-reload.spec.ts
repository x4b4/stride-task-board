import { card, expect, test } from './helpers'
import { closeBeforeReload, closeWithStaleAddress } from './close-reload-cases'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`closing a task survives an immediate reload and Forward still opens it (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await closeBeforeReload(board, false)
  })
  test(`a stale reload address does not reopen the closed task (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await closeWithStaleAddress(board, false)
  })
}

// If tab storage is blocked, the original history marker still handles reload.
test('close and Forward work without session storage', async ({ board }) => {
  const blockSessionStorage = () => {
    const denied = () => { throw new DOMException('Storage blocked', 'SecurityError') }
    Object.defineProperty(window, 'sessionStorage', { get: denied })
  }
  await board.evaluate(blockSessionStorage)
  await board.addInitScript(blockSessionStorage)
  await closeBeforeReload(board, false)
})

test('a recently closed task remains a valid direct link in either tab', async ({ board, context }) => {
  const title = 'Design onboarding empty states'
  await card(board, title).press('Enter')
  const panel = board.getByRole('dialog', { name: 'Task: ' + title })
  await expect(panel).toBeVisible()
  const address = board.url()
  await board.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
  await expect(board).not.toHaveURL(/#task=/)
  const other = await context.newPage()
  try {
    await other.goto(address)
    const otherPanel = other.getByRole('dialog', { name: 'Task: ' + title })
    await expect(otherPanel).toBeVisible()
    await other.reload()
    await expect(otherPanel).toBeVisible()
    await expect(panel).toHaveCount(0)
  } finally {
    await other.close()
  }
  await board.goto('about:blank')
  await board.goto(address)
  await expect(panel).toBeVisible()
  await board.reload()
  await expect(panel).toBeVisible()
})

test('a close marker expires instead of hiding an old task link', async ({ board }) => {
  const title = 'Design onboarding empty states'
  await card(board, title).press('Enter')
  const panel = board.getByRole('dialog', { name: 'Task: ' + title })
  await expect(panel).toBeVisible()
  const address = board.url()
  await board.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
  await expect(board).not.toHaveURL(/#task=/)
  const later = await board.evaluate(() => Date.now() + 120_000)
  await board.clock.setFixedTime(new Date(later))
  await board.evaluate((stale) => history.replaceState(null, '', stale), address)
  await board.reload()
  await expect(panel).toBeVisible()
})
