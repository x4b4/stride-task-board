import AxeBuilder from '@axe-core/playwright'
import type { Locator, Page } from '@playwright/test'
import { expect } from './helpers'

export async function peopleQuickAdd(board: Page, touch: boolean) {
  await board.setViewportSize({ width: 320, height: 720 })
  await board.clock.setFixedTime(new Date(2026, 5, 10, 12))
  await expect.poll(() => board.evaluate(() => localStorage.getItem('stride-demo'))).not.toBeNull()
  await board.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    state.members.push({ id: 'empty-person', name: 'Empty Person', color: '#7048C6', created_at: '2026-06-10T12:00:00Z' })
    const dated = state.tasks.find((task: { title: string }) => task.title === 'Fix drag flicker in Safari')
    dated.due_date = '2026-06-09'
    const task = state.tasks[0]
    state.tasks.push({ ...task, id: 'nobody-due', title: 'Unassigned sample', due_date: '2026-06-10', assignee_ids: [] })
    localStorage.setItem('stride-demo', JSON.stringify(state))
  })
  await board.reload()
  const act = async (button: Locator) => {
    await button.scrollIntoViewIfNeeded()
    if (touch) await button.tap()
    else await button.press('Enter')
  }
  const modal = board.getByRole('dialog', { name: 'Create task' })
  const selected = (name: string) => modal.getByRole('button', { name: new RegExp(' ' + name + '$') })
  const title = modal.getByLabel('Task title')
  const due = modal.getByLabel('Due date', { exact: true })
  const launch = board.getByRole('button', { name: 'New task', exact: true })
  const readTask = (name: string) => board.evaluate((name) => {
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    const task = state.tasks.find((t: { title: string }) => t.title === name)
    return task && { due: task.due_date, people: state.members.filter((m: { id: string }) => task.assignee_ids.includes(m.id)).map((m: { name: string }) => m.name) }
  }, name)
  const count = () => board.evaluate(() => JSON.parse(localStorage.getItem('stride-demo')!).tasks.length)

  // A contextual add must not inherit an unrelated unfinished task.
  await act(launch)
  await title.fill('Keep my draft')
  await due.fill('2027-01-03')
  await act(selected('Mia Lopez'))
  await title.press('Escape')
  await expect(modal).toHaveCount(0)

  await act(board.getByRole('button', { name: 'Calendar view' }))
  await act(board.getByRole('button', { name: 'People', exact: true }))
  const before = await count()
  const day = board.getByRole('region', { name: 'Leo Park' }).getByRole('button', { name: 'New task due June 9, Leo Park' })
  await expect(day).toBeVisible()
  const box = (await day.boundingBox())!
  expect(box.width).toBeGreaterThanOrEqual(44)
  expect(box.height).toBeGreaterThanOrEqual(44)
  await act(day)
  await expect(title).toHaveValue('')
  await expect(due).toHaveValue('2026-06-09')
  await expect(selected('Leo Park')).toHaveAttribute('aria-pressed', 'true')
  await expect(selected('Mia Lopez')).toHaveAttribute('aria-pressed', 'false')
  expect(await count()).toBe(before)
  await act(modal.getByRole('button', { name: 'Cancel' }))
  if (!touch) await expect(day).toBeFocused()
  await act(day)
  await title.fill('Phone day task')
  await act(modal.getByRole('button', { name: 'Create task' }))
  await expect.poll(() => readTask('Phone day task')).toEqual({ due: '2026-06-09', people: ['Leo Park'] })
  await expect(board.getByRole('region', { name: 'Leo Park' })).toContainText('Phone day task')

  // Even a busy person can start a task for a day that has no entries.
  const leo = board.getByRole('region', { name: 'Leo Park' })
  const addLeo = leo.getByRole('button', { name: 'New task for Leo Park', exact: true })
  await expect(addLeo).toBeVisible()
  const headerBox = (await addLeo.boundingBox())!
  expect(headerBox.width).toBeGreaterThanOrEqual(44)
  expect(headerBox.height).toBeGreaterThanOrEqual(44)
  await expect(leo).not.toContainText('Fri, Jun 12')
  await act(addLeo)
  await expect(title).toHaveValue('')
  await expect(due).toHaveValue('')
  await expect(selected('Leo Park')).toHaveAttribute('aria-pressed', 'true')
  await expect(selected('Mia Lopez')).toHaveAttribute('aria-pressed', 'false')
  await act(modal.getByRole('button', { name: 'Cancel' }))
  if (!touch) await expect(addLeo).toBeFocused()
  await act(addLeo)
  await title.fill('New day for Leo')
  await due.fill('2026-06-12')
  await act(modal.getByRole('button', { name: 'Create task' }))
  await expect.poll(() => readTask('New day for Leo')).toEqual({ due: '2026-06-12', people: ['Leo Park'] })
  await expect(leo).toContainText('Fri, Jun 12')
  await expect(leo).toContainText('New day for Leo')

  const empty = board.getByRole('region', { name: 'Empty Person' })
  const addEmpty = empty.getByRole('button', { name: 'New task for Empty Person' })
  await act(addEmpty)
  await expect(title).toHaveValue('')
  await expect(due).toHaveValue('')
  await expect(selected('Empty Person')).toHaveAttribute('aria-pressed', 'true')
  await expect(selected('Mia Lopez')).toHaveAttribute('aria-pressed', 'false')
  await title.fill('Undated person task')
  await act(modal.getByRole('button', { name: 'Create task' }))
  await expect.poll(() => readTask('Undated person task')).toEqual({ due: null, people: ['Empty Person'] })

  const nobody = board.getByRole('region', { name: 'Nobody assigned' })
  await act(nobody.getByRole('button', { name: 'New task due June 10, Nobody assigned' }))
  await expect(due).toHaveValue('2026-06-10')
  for (const member of ['Leo Park', 'Mia Lopez', 'Empty Person']) {
    await expect(selected(member)).toHaveAttribute('aria-pressed', 'false')
  }
  await title.fill('Unassigned phone task')
  await act(modal.getByRole('button', { name: 'Create task' }))
  await expect.poll(() => readTask('Unassigned phone task')).toEqual({ due: '2026-06-10', people: [] })
  await expect(nobody).toContainText('Unassigned phone task')
  await act(nobody.getByRole('button', { name: 'New unassigned task', exact: true }))
  await expect(due).toHaveValue('')
  for (const member of ['Leo Park', 'Mia Lopez', 'Empty Person']) {
    await expect(selected(member)).toHaveAttribute('aria-pressed', 'false')
  }
  await title.fill('New unassigned day')
  await due.fill('2026-06-11')
  await act(modal.getByRole('button', { name: 'Create task' }))
  await expect.poll(() => readTask('New unassigned day')).toEqual({ due: '2026-06-11', people: [] })
  await expect(nobody).toContainText('New unassigned day')

  await act(launch)
  await expect(title).toHaveValue('Keep my draft')
  await expect(due).toHaveValue('2027-01-03')
  await expect(selected('Mia Lopez')).toHaveAttribute('aria-pressed', 'true')
  await act(modal.getByRole('button', { name: 'Cancel' }))
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  expect((await new AxeBuilder({ page: board }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations).toEqual([])
}
