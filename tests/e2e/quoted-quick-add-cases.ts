import type { Locator, Page } from '@playwright/test'
import { card, column, expect } from './helpers'

const activate = (target: Locator, phone: boolean) => phone ? target.tap() : target.press('Enter')
const person = 'Smith, Jane'
const label = 'QA; Review'
const quote = 'Jane "JJ" Smith'
const saved = (board: Page, title: string) => board.evaluate(title => {
  const { tasks } = JSON.parse(localStorage.getItem('stride-demo')!)
  const task = tasks.find((task: { title: string }) => task.title === title)
  return task && { people: task.assignee_ids, labels: task.label_ids, due: task.due_date, priority: task.priority }
}, title)

export async function quotedQuickAdd(board: Page, phone: boolean) {
  if (phone) await board.setViewportSize({ width: 320, height: 720 })
  await board.evaluate(({ person, label, quote }) => {
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    const member = state.members[0], tag = state.labels[0]
    state.members.push({ ...member, id: 'quote-person', name: person }, { ...member, id: 'similar-person', name: 'Smith, Janet' }, { ...member, id: 'escaped-person', name: quote })
    state.labels.push({ ...tag, id: 'quote-tag', name: label }, { ...tag, id: 'similar-tag', name: 'QA; Reviewer' })
    localStorage.setItem('stride-demo', JSON.stringify(state))
  }, { person, label, quote })
  await board.reload()
  await expect(card(board, 'Weekly digest email')).toBeVisible()

  const todo = column(board, 'To Do')
  await activate(todo.getByText('Quick add', { exact: true }), phone)
  const input = todo.getByLabel('New task title')
  const matches = todo.getByRole('list', { name: 'Added to the task' })
  await input.fill('Send update @"Smith, Jane" #"QA; Review" !high tomorrow')
  await expect(matches).toContainText(person)
  await expect(matches).toContainText(label)
  await expect(matches.getByRole('listitem')).toHaveCount(4)
  await input.press('Enter')
  await expect(card(board, 'Send update')).toBeVisible()
  await expect.poll(() => saved(board, 'Send update')).toMatchObject({ people: ['quote-person'], labels: ['quote-tag'], priority: 'high', due: expect.any(String) })

  await input.fill('Keep label @“Smith, Jane” #“QA; Review”')
  await expect(matches).toContainText(label)
  await activate(todo.getByTitle('Keep “#“QA; Review”” in the title instead'), phone)
  await expect(matches.getByRole('listitem')).toHaveCount(1)
  await expect(matches).toContainText(person)
  await input.press('Enter')
  await expect(card(board, 'Keep label #“QA; Review”')).toBeVisible()
  await expect.poll(() => saved(board, 'Keep label #“QA; Review”')).toMatchObject({ people: ['quote-person'], labels: [], due: null })

  for (const title of ['No guess @"Smith, Jan" #"QA; Rev"', 'Incomplete @"Smith, Jane #bug tomorrow']) {
    await input.fill(title)
    await expect(matches).toHaveCount(0)
    await input.press('Enter')
    await expect(card(board, title)).toBeVisible()
    await expect.poll(() => saved(board, title)).toMatchObject({ people: [], labels: [], due: null })
  }

  // A multiline paste in Quick add opens the list preview, using exactly the same parser.
  await input.evaluate((el, text) => {
    const data = new DataTransfer()
    data.setData('text/plain', text)
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
  }, '- Pasted @“Smith, Jane” #“QA; Review”\n- Escaped @"Jane ""JJ"" Smith"\n- Unmatched #"Unknown @ava"')
  const dialog = board.getByRole('dialog', { name: 'Add a list of tasks' })
  await expect(dialog.getByRole('listitem').filter({ hasText: 'Pasted' }).first()).toContainText(person)
  await expect(dialog.getByRole('list', { name: 'Added to “Pasted”' })).toContainText(label)
  await expect(dialog.getByRole('list', { name: 'Added to “Escaped”' })).toContainText(quote)
  await expect(dialog.getByText('Unmatched #"Unknown @ava"', { exact: true })).toBeVisible()
  await activate(dialog.getByRole('button', { name: 'Add 3 tasks' }), phone)
  await expect(dialog).toBeHidden()
  await expect.poll(() => saved(board, 'Pasted')).toMatchObject({ people: ['quote-person'], labels: ['quote-tag'] })
  await expect.poll(() => saved(board, 'Escaped')).toMatchObject({ people: ['escaped-person'], labels: [] })
  await expect.poll(() => saved(board, 'Unmatched #"Unknown @ava"')).toMatchObject({ people: [], labels: [] })
  await board.reload()
  await expect(card(board, 'Pasted')).toBeVisible()
  expect(await saved(board, 'Send update')).toMatchObject({ people: ['quote-person'], labels: ['quote-tag'] })
  expect(await board.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
}
