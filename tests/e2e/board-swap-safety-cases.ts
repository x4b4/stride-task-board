import type { Locator, Page } from '@playwright/test'
import { card, expect } from './helpers'

const TITLE = 'Weekly digest email'
const RESTORED = 'From the backup'
const press = (locator: Locator, phone: boolean) => phone ? locator.tap() : locator.press('Enter')
const backup = (page: Page) => page.evaluate(({ title, restored }) => {
  const state = JSON.parse(localStorage.getItem('stride-demo')!)
  const task = state.tasks.find((t: { title: string }) => t.title === title)
  task.title = restored
  return { id: task.id as string, text: JSON.stringify({ app: 'stride', ...state }), description: task.description as string | null }
}, { title: TITLE, restored: RESTORED })
const persisted = (page: Page, id: string) => page.evaluate(id => JSON.parse(localStorage.getItem('stride-demo')!).tasks.find((t: { id: string }) => t.id === id) ?? null, id)
const restore = async (page: Page, text: string, phone: boolean) => {
  await page.getByLabel('Backup file').first().setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(text) })
  await press(page.getByRole('button', { name: 'Replace', exact: true }), phone)
}

export async function pendingDeletion(board: Page, phone: boolean) {
  if (phone) await board.setViewportSize({ width: 320, height: 720 })
  const now = new Date()
  await board.clock.install({ time: now })
  await board.clock.pauseAt(new Date(+now + 1000))
  const file = await backup(board)
  const tick = async (locator: Locator) => {
    await expect.poll(async () => {
      await board.clock.runFor(100)
      return locator.isVisible()
    }).toBe(true)
  }
  const remove = async () => {
    await press(card(board, TITLE), phone)
    await press(board.getByLabel('Delete task'), phone)
    await expect(card(board, TITLE)).toHaveCount(0)
    expect(await persisted(board, file.id)).not.toBeNull()
  }
  await remove()
  await restore(board, '{}', phone)
  await tick(board.getByText('Couldn’t restore that file'))
  expect(await persisted(board, file.id)).not.toBeNull()
  await press(board.locator('[data-sonner-toast]').filter({ hasText: 'Task deleted' }).getByRole('button', { name: 'Undo' }), phone)
  await tick(card(board, TITLE))
  // The failed restore and its Undo survived a reload. Start the valid restore on a clean page.
  await board.clock.resume()
  await board.reload()
  await expect(card(board, TITLE)).toBeVisible()
  const nextNow = await board.evaluate(() => Date.now())
  await board.clock.pauseAt(new Date(nextNow + 1500))

  await remove()
  await restore(board, file.text, phone)
  await tick(card(board, RESTORED))
  await board.clock.fastForward(7000)
  await expect(card(board, RESTORED)).toBeVisible()
  expect(await persisted(board, file.id)).toMatchObject({ title: RESTORED })
  // This restores the old board as it actually stood, with its deliberate delete complete.
  await press(board.locator('[data-sonner-toast]').filter({ hasText: 'Backup restored' }).getByRole('button', { name: 'Undo' }), phone)
  expect(await persisted(board, file.id)).toBeNull()
  await expect.poll(async () => {
    await board.clock.runFor(100)
    return card(board, RESTORED).count()
  }).toBe(0)
  if (!phone) {
    await board.keyboard.press('ControlOrMeta+z')
    await tick(board.getByText('Nothing to undo'))
  }
  await board.clock.resume()
  await board.reload()
  await expect(card(board, 'Design onboarding empty states')).toBeVisible()
  expect(await persisted(board, file.id)).toBeNull()
}

export async function staleTimer(board: Page, phone: boolean) {
  if (phone) await board.setViewportSize({ width: 320, height: 720 })
  await board.clock.install()
  await press(board.getByLabel('Mark “Design onboarding empty states” as done'), phone)
  await expect(board.getByRole('button', { name: 'Undo' })).toBeVisible()
  const file = await backup(board)
  await press(card(board, TITLE), phone)
  await press(board.getByRole('button', { name: 'Focus on this task' }), phone)
  const focus = board.getByRole('dialog', { name: `Focus: ${TITLE}` })
  await press(focus.getByRole('button', { name: 'Start' }), phone)
  await board.keyboard.press('Escape')
  const session = () => board.evaluate(() => sessionStorage.getItem('stride-focus-session'))
  const before = await session()
  expect(before).toBeTruthy()
  await restore(board, '{}', phone)
  await expect(board.getByText('Couldn’t restore that file')).toBeVisible()
  expect(await session()).toBe(before)
  await restore(board, file.text, phone)
  await expect(card(board, RESTORED)).toBeVisible()
  await expect.poll(session).toBeNull()
  await expect(board.getByRole('button', { name: 'Undo' })).toHaveCount(1)
  await expect(board.getByRole('button', { name: /Return to focus/ })).toHaveCount(0)
  await board.clock.fastForward(60 * 60_000)
  expect(await persisted(board, file.id)).toMatchObject({ title: RESTORED, description: file.description })
  await board.reload()
  await expect(card(board, RESTORED)).toBeVisible()
  expect(await session()).toBeNull()
}
