import type { Page } from '@playwright/test'
import { expect } from './helpers'

export async function selectedLogged(board: Page, mobile = false) {
  const activate = (target: ReturnType<Page['locator']>) => mobile ? target.tap() : target.press('Enter')
  await activate(board.getByRole('button', { name: 'List view' }))
  await board.getByLabel('Group by').selectOption('none')
  const cases = [['Design onboarding empty states', '45m'], ['Pick a name and draw the logo', '1h 30m'], ['Keyboard shortcuts for the whole board', '15m']] as const
  for (const [title, minutes] of cases) {
    await activate(board.getByRole('button', { name: title, exact: true }))
    const drawer = board.getByRole('dialog', { name: `Task: ${title}` })
    await activate(drawer.getByRole('button', { name: 'Log time', exact: true }))
    await board.getByLabel('Type a time').fill(minutes)
    await board.keyboard.press('Enter')
    await expect(drawer.getByRole('button', { name: `${minutes} spent` })).toBeVisible()
    await activate(drawer.getByRole('button', { name: 'Close', exact: true }))
  }
  await board.getByLabel('Group by').selectOption('person')
  await activate(board.getByRole('button', { name: 'Select', exact: true }))
  const bar = board.getByRole('group', { name: 'Selected tasks' })
  const logged = bar.getByRole('img', { name: /logged on/ })
  const tick = (title: string) => board.getByRole('checkbox', { name: title, exact: true }).first()
  const toggle = (title: string) => tick(title).press('Space')
  await expect(logged).toHaveCount(0)
  await toggle(cases[0][0])
  await expect(logged).toHaveAccessibleName('45m logged on 1 of 1 selected task')
  await toggle(cases[1][0])
  await expect(logged).toHaveText('2h 15m logged')
  await toggle(cases[2][0])
  await expect(logged).toHaveAccessibleName('2h 30m logged on 3 of 3 selected tasks')
  await expect(board.getByRole('checkbox', { name: cases[2][0], exact: true }).last()).toBeChecked()
  await toggle('Let people reorder labels')
  await expect(logged).toHaveText('2h 30m logged (3/4)')
  await expect(logged).toHaveAccessibleName('2h 30m logged on 3 of 4 selected tasks')
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  const search = board.getByLabel('Search tasks').filter({ visible: true })
  await search.fill('Design onboarding')
  await expect(logged).toHaveAccessibleName('45m logged on 1 of 1 selected task')
  await toggle(cases[0][0])
  await expect(logged).toHaveCount(0)
}
