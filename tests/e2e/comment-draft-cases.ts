import type { Page } from '@playwright/test'
import { card, expect } from './helpers'

/** Hold only the synthetic demo backend's comment write, not other board traffic. */
async function holdCommentPosts(page: Page) {
  await page.evaluate(async () => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((name) => /\/assets\/demoApi-[^/]+\.js$/.test(name))
    if (!url) throw new Error('Demo backend was not loaded')
    const mod = await import(url)
    const backend = Object.values(mod).find((value) => value && typeof value === 'object' && typeof (value as { addComment?: unknown }).addComment === 'function') as { addComment: (...args: unknown[]) => Promise<unknown> } | undefined
    if (!backend) throw new Error('Demo comment method was not found')
    const original = backend.addComment.bind(backend)
    const gate = window as Window & { finishCommentPost?: (success: boolean) => void }
    backend.addComment = async (...args) => {
      const success = await new Promise<boolean>((resolve) => { gate.finishCommentPost = resolve })
      delete gate.finishCommentPost
      if (!success) throw new Error('Synthetic comment post failed')
      return original(...args)
    }
  })
}

async function release(page: Page, success = true) {
  await expect.poll(() => page.evaluate(() => typeof (window as Window & { finishCommentPost?: unknown }).finishCommentPost)).toBe('function')
  await page.evaluate((value) => (window as Window & { finishCommentPost?: (success: boolean) => void }).finishCommentPost?.(value), success)
}

export async function commentDraftSafety(board: Page, phone = false) {
  await holdCommentPosts(board)
  const task = card(board, 'Weekly digest email')
  const open = async () => phone ? task.tap() : task.click()
  await open()
  const dialog = board.getByRole('dialog')
  const draft = dialog.getByRole('textbox', { name: 'Comment' })
  const post = dialog.getByRole('button', { name: 'Comment', exact: true })
  const posting = dialog.getByRole('button', { name: 'Posting…', exact: true })
  const posted = (body: string) => dialog.getByRole('listitem').filter({ hasText: body })
  const send = async () => phone ? post.tap() : post.click()

  await draft.fill('First comment')
  await send()
  await expect(posting).toBeDisabled()
  await draft.fill('Next unsent comment')
  await release(board)
  await expect(posted('First comment')).toHaveCount(1)
  await expect(draft).toHaveValue('Next unsent comment')
  await expect(post).toBeEnabled()

  // Closing and reopening the drawer while the second post is in flight
  // should neither permit a duplicate nor leave the posted draft behind.
  await send()
  await expect(posting).toBeDisabled()
  await board.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await open()
  await expect(posting).toBeDisabled()
  await release(board)
  await expect(posted('Next unsent comment')).toHaveCount(1)
  await expect(draft).toHaveValue('')
  await expect(post).toBeDisabled()

  // A failed post keeps the exact draft available for retry.
  await draft.fill('Retry this comment')
  await send()
  await release(board, false)
  await expect(post).toBeEnabled()
  await expect(draft).toHaveValue('Retry this comment')
  await expect(posted('Retry this comment')).toHaveCount(0)
  await send()
  await release(board)
  await expect(posted('Retry this comment')).toHaveCount(1)
  await expect(draft).toHaveValue('')
}
