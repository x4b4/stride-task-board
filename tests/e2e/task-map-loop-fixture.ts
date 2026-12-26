import type { Page } from '@playwright/test'

/** A demo board containing a circular wait, as can happen when two tabs save at once. */
export async function seedLoop(board: Page) {
  await board.evaluate(() => {
    const store = JSON.parse(localStorage.getItem('stride-demo')!)
    const task = (title: string) => store.tasks.find((t: { title: string }) => t.title === title)
    const flicker = task('Fix drag flicker in Safari')
    const reorder = task('Let people reorder labels')
    const digest = task('Weekly digest email')
    flicker.description += `\n\nWaiting on #${reorder.id}`
    digest.description += `\n\nWaiting on #${reorder.id}`
    localStorage.setItem('stride-demo', JSON.stringify(store))
  })
  await board.reload()
}
