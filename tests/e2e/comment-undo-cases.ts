import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { card, expect } from './helpers'

const TASK = 'Keyboard shortcuts for the whole board'
const TEXT = 'Press ? anywhere to see the full list.'

/** A deleted comment comes back with Undo, and only goes for good once the wait ends. */
export async function commentUndo(board: Page, phone = false) {
  const saved = () => board.evaluate(() => JSON.parse(localStorage.getItem('stride-demo')!).comments.length as number)
  const comment = board.getByRole('listitem').filter({ hasText: TEXT })
  const undo = board.getByRole('button', { name: 'Undo' })
  const remove = async () => {
    const button = comment.getByRole('button', { name: 'Delete comment' })
    if (phone) await button.tap()
    else await button.press('Enter')
    await expect(comment).toHaveCount(0)
  }
  await board.clock.install() // so the test needn't sit through the wait
  await card(board, TASK).click()
  const date = await comment.getByTitle(/\d/).getAttribute('title')

  await remove()
  expect(await saved()).toBe(1)
  await expect(undo).toBeVisible()
  expect((await new AxeBuilder({ page: board }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations).toEqual([])
  if (phone) await undo.tap()
  else await undo.click()
  await expect(comment.getByTitle(date!)).toBeVisible()
  await expect(undo).toHaveCount(0)

  // The shortcut does the same, from the board.
  if (!phone) {
    await remove()
    await board.keyboard.press('Escape')
    await expect(card(board, TASK).getByTitle('1 comment')).toHaveCount(0)
    await board.keyboard.press('ControlOrMeta+z')
    await expect(board.getByText('Your comment is back')).toBeVisible()
    await expect(card(board, TASK).getByTitle('1 comment')).toBeVisible()
    await card(board, TASK).click()
  }

  // An undone delete never comes true later, and one left alone does.
  await board.clock.fastForward(7000)
  expect(await saved()).toBe(1)
  await remove()
  expect(await saved()).toBe(1)
  await board.clock.fastForward(7000)
  await expect.poll(saved).toBe(0)
  await expect(undo).toHaveCount(0)
  await expect(comment).toHaveCount(0)
}

/** Leaving the page counts as "didn't undo". */
export async function commentDeleteThenReload(board: Page) {
  await card(board, TASK).click()
  await board.getByRole('button', { name: 'Delete comment' }).click()
  await board.reload()
  await expect(board.getByRole('textbox', { name: 'Comment' })).toBeVisible()
  await expect(board.getByText('created this task')).toBeVisible()
  await expect(board.getByText(TEXT)).toHaveCount(0)
}
