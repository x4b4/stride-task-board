import type { Page, Locator } from '@playwright/test'
import { expect } from './helpers'

const names = Array.from({ length: 14 }, (_, i) => `Turn ${String(i + 1).padStart(2, '0')}`)

export async function standupTeam(board: Page, touch: boolean) {
  await board.setViewportSize({ width: 320, height: 720 })
  await expect.poll(() => board.evaluate(() => localStorage.getItem('stride-demo'))).not.toBeNull()
  await board.evaluate((names) => {
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    const example = state.tasks[0]
    names.forEach((name, i) => {
      const id = `standup-person-${i}`
      state.members.push({ id, name, color: '#7048C6', created_at: new Date(2026, 5, 10, 12, i).toISOString() })
      state.tasks.push({
        ...example, id: `standup-task-${i}`, title: `Standup visible fixture ${name}`, description: '',
        status: 'todo', position: i, due_date: null, assignee_ids: [id], label_ids: [],
      })
    })
    localStorage.setItem('stride-demo', JSON.stringify(state))
  }, names)
  await board.reload()
  await board.getByLabel('Search tasks').filter({ visible: true }).fill('Standup visible fixture')
  const act = async (button: Locator) => {
    if (touch) await button.tap()
    else await button.press('Enter')
  }
  await act(board.getByRole('button', { name: 'Open menu' }))
  await act(board.getByRole('button', { name: 'Board options' }))
  await act(board.getByRole('button', { name: 'Stand-up', exact: true }))
  const dialog = board.getByRole('dialog', { name: 'Stand-up' })
  const team = dialog.getByRole('group', { name: 'Team' })
  const selected = team.getByRole('button', { pressed: true })
  const current = async (name: string) => {
    await expect(dialog.getByRole('heading', { level: 2 })).toHaveText(name)
    await expect(selected).toHaveAccessibleName(name)
    await expect.poll(() => team.evaluate((el) => {
      const strip = el.getBoundingClientRect()
      const active = el.querySelector('[aria-pressed="true"]')!.getBoundingClientRect()
      return active.left >= strip.left - 1 && active.right <= strip.right + 1
    })).toBe(true)
  }
  await expect(team.getByRole('button')).toHaveCount(names.length)
  expect(await team.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true)
  await current(names[0])
  // Browsing the strip does not change the turn. Next brings the new turn back into view.
  await team.evaluate((el) => { el.scrollLeft = el.scrollWidth })
  await expect(selected).toHaveAccessibleName(names[0])
  expect(await team.evaluate((el) => el.querySelector('[aria-pressed="true"]')!.getBoundingClientRect().right < el.getBoundingClientRect().left)).toBe(true)
  const next = dialog.getByRole('button', { name: 'Next', exact: true })
  await act(next)
  await current(names[1])
  if (!touch) await expect(next).toBeFocused()

  for (const name of names.slice(2)) {
    if (touch) await act(next)
    else await board.keyboard.press('ArrowRight')
    await current(name)
    if (!touch) await expect(dialog.getByRole('button', { name: name === names.at(-1) ? 'Finish' : 'Next', exact: true })).toBeFocused()
  }
  const size = (await selected.boundingBox())!
  if (touch) {
    expect(size.width).toBeGreaterThanOrEqual(44)
    expect(size.height).toBeGreaterThanOrEqual(44)
  }
  const endScroll = await team.evaluate((el) => el.scrollLeft)
  expect(endScroll).toBeGreaterThan(0)
  // Opening a task hides the meeting; returning must reveal the same active person.
  await act(dialog.getByRole('button', { name: `Standup visible fixture ${names.at(-1)}`, exact: true }))
  const drawer = board.getByRole('dialog', { name: `Task: Standup visible fixture ${names.at(-1)}` })
  await expect(drawer).toBeVisible()
  await act(drawer.getByRole('button', { name: 'Close', exact: true }))
  await current(names.at(-1)!)
  for (const name of names.slice(0, -1).reverse()) {
    if (touch) await act(dialog.getByRole('button', { name: 'Back', exact: true }))
    else await board.keyboard.press('ArrowLeft')
    await current(name)
  }
  expect(await team.evaluate((el) => el.scrollLeft)).toBeLessThan(endScroll)
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
}
