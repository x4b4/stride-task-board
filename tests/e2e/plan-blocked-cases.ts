import type { Locator, Page } from '@playwright/test'
import { expect } from './helpers'

const act = (board: Page, button: Locator) => board.viewportSize()!.width <= 320 ? button.tap() : button.press('Enter')

async function fixture(board: Page, loop: boolean) {
  await board.clock.setFixedTime(new Date(2026, 5, 10, 9))
  await board.evaluate((circular) => {
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    const find = (title: string) => state.tasks.find((t: { title: string }) => t.title === title)
    const held = find('Let people reorder labels')
    const blocker = find('Fix drag flicker in Safari')
    const ready = find('Weekly digest email')
    held.title = 'Planner held'
    held.due_date = null
    held.description = `Waiting on #${blocker.id}`
    blocker.title = 'Outside prerequisite'
    blocker.due_date = circular ? '2026-06-19' : null
    blocker.description = circular ? `Waiting on #${held.id}` : null
    ready.title = circular ? 'Planner also held' : 'Planner ready'
    ready.due_date = null
    ready.description = circular ? `Waiting on #${blocker.id}` : null
    localStorage.setItem('stride-demo', JSON.stringify(state))
  }, loop)
  await board.reload()
  await act(board, board.getByRole('button', { name: 'Calendar view' }))
  const search = board.getByLabel('Search tasks').filter({ visible: true })
  await search.fill('Planner')
  return search
}

async function plan(board: Page) {
  await act(board, board.getByRole('button', { name: 'Plan for me' }).filter({ visible: true }))
  const option = board.getByRole('button', { name: '2h', exact: true })
  await expect(option).toBeInViewport({ ratio: 1 })
  await act(board, option)
}

const savedDates = (board: Page) => board.evaluate(() => Object.fromEntries(
  JSON.parse(localStorage.getItem('stride-demo')!).tasks
    .filter((t: { title: string }) => t.title.startsWith('Planner') || t.title === 'Outside prerequisite')
    .map((t: { title: string; due_date: string | null }) => [t.title, t.due_date]),
))

export async function partialPlan(board: Page) {
  const search = await fixture(board, false)
  await plan(board)
  await expect(board.getByText(/^1 task planned, .* · 1 task blocked$/)).toBeVisible()
  await expect.poll(() => savedDates(board)).toEqual({
    'Planner held': null,
    'Outside prerequisite': null,
    'Planner ready': expect.stringMatching(/^2026-06-/),
  })
  await act(board, board.getByRole('button', { name: 'Undo' }).first())
  await expect.poll(() => savedDates(board)).toEqual({
    'Planner held': null,
    'Outside prerequisite': null,
    'Planner ready': null,
  })
  await search.fill('Planner held')
  await plan(board)
  await expect(board.getByText('No dates planned · 1 task blocked')).toBeVisible()
  await expect(board.getByText('Resolve circular waits or include undated prerequisites.')).toBeVisible()
  await expect.poll(() => savedDates(board)).toEqual({
    'Planner held': null,
    'Outside prerequisite': null,
    'Planner ready': null,
  })
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
}

export async function circularPlan(board: Page) {
  await fixture(board, true)
  await plan(board)
  await expect(board.getByText('No dates planned · 2 tasks blocked')).toBeVisible()
  await expect(board.getByRole('button', { name: 'Undo' })).toHaveCount(0)
  await expect(board.getByRole('heading', { name: 'June 2026' })).toHaveCount(1)
  await expect.poll(() => savedDates(board)).toEqual({
    'Planner held': null,
    'Outside prerequisite': '2026-06-19',
    'Planner also held': null,
  })
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
}
