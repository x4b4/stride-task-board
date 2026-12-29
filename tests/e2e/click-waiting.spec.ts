import { clickWaiting } from './click-waiting-cases'
import { card, expect, test } from './helpers'

const TASK = 'Let people reorder labels', BLOCKER = 'Fix drag flicker in Safari'

clickWaiting('click')

test('the list does the same, and stays plain while selecting', async ({ board }) => {
  await board.getByRole('button', { name: 'List view' }).click()
  const row = board.getByRole('listitem').filter({ hasText: TASK })
  await row.getByRole('button', { name: /Show what it waits on/ }).press('Enter')
  await board.keyboard.press('ArrowDown')
  await board.keyboard.press('Enter')
  await expect(board.getByRole('dialog', { name: BLOCKER })).toBeVisible()
  await board.keyboard.press('Escape')
  await expect(board.getByRole('dialog')).toHaveCount(0)
  await board.getByRole('button', { name: 'Select', exact: true }).click()
  await expect(row).toContainText('Waiting')
  await expect(board.getByRole('button', { name: /Show what it waits on/ })).toHaveCount(0)
})

test('a task due too early shows the later date', async ({ board }) => {
  await board.clock.setFixedTime(new Date(2026, 5, 10, 9))
  await board.evaluate(([task, blocker]) => {
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    const find = (title: string) => state.tasks.find((t: { title: string }) => t.title === title)
    find(task).due_date = '2026-06-15'
    find(blocker).due_date = '2026-06-18'
    localStorage.setItem('stride-demo', JSON.stringify(state))
  }, [TASK, BLOCKER])
  await board.reload()
  await card(board, TASK).getByRole('button', { name: 'Due too early. Show what it waits on' }).click()
  await expect(board.getByRole('dialog', { name: `“${TASK}” waits on` }).getByRole('button', { name: `${BLOCKER} Jun 18` })).toBeVisible()
})

test('Escape closes a dependency as soon as its drawer appears', async ({ board }) => {
  const mark = card(board, TASK).getByRole('button', { name: /Show what it waits on/ })
  await mark.click()
  const menu = board.getByRole('dialog', { name: `“${TASK}” waits on` })
  // Deliver the key in the first microtask that observes the drawer in the DOM,
  // before a delayed effect could register its keyboard handler.
  await board.evaluate((blocker) => {
    const observer = new MutationObserver(() => {
      if (!document.querySelector(`[role="dialog"][aria-label="Task: ${blocker}"]`)) return
      observer.disconnect()
      document.documentElement.dataset.openedDependency = 'yes'
      document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    })
    observer.observe(document.body, { childList: true, subtree: true })
  }, BLOCKER)
  await menu.getByRole('button', { name: BLOCKER }).click()
  await expect(board.locator('html')).toHaveAttribute('data-opened-dependency', 'yes')
  await expect(board.getByRole('dialog')).toHaveCount(0)
  await expect(board).not.toHaveURL(/#task=/)
  await expect(mark).toBeFocused()
})

test('Tab reaches the first control when a dependency drawer appears', async ({ board }) => {
  const mark = card(board, TASK).getByRole('button', { name: /Show what it waits on/ })
  await mark.click()
  const menu = board.getByRole('dialog', { name: `“${TASK}” waits on` })
  await board.evaluate((blocker) => {
    const observer = new MutationObserver(() => {
      const panel = document.querySelector(`[role="dialog"][aria-label="Task: ${blocker}"]`)
      if (!panel) return
      observer.disconnect()
      const key = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
      document.activeElement?.dispatchEvent(key)
      document.documentElement.dataset.earlyTab = String(key.defaultPrevented && panel.contains(document.activeElement) && document.activeElement !== panel)
    })
    observer.observe(document.body, { childList: true, subtree: true })
  }, BLOCKER)
  await menu.getByRole('button', { name: BLOCKER }).click()
  await expect(board.locator('html')).toHaveAttribute('data-early-tab', 'true')
  await board.keyboard.press('Escape')
  await expect(board.getByRole('dialog')).toHaveCount(0)
  await expect(mark).toBeFocused()
})
