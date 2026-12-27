import { readFile } from 'node:fs/promises'
import type { Locator, Page } from '@playwright/test'
import { card, expect } from './helpers'

const title = 'Quoted names demo'
const person = 'Smith, Jane'
const label = 'QA; "Review" | R&D'
const act = async (locator: Locator, phone: boolean) => {
  await locator.scrollIntoViewIfNeeded()
  if (phone) await locator.tap()
  else await locator.press('Enter')
}
const persisted = (page: Page, name: string) => page.evaluate(name => {
  const state = JSON.parse(localStorage.getItem('stride-demo')!)
  return state.tasks.filter((task: { title: string }) => task.title === name).map((task: { assignee_ids: string[]; label_ids: string[] }) => ({
    people: state.members.filter((m: { id: string }) => task.assignee_ids.includes(m.id)).map((m: { name: string }) => m.name),
    labels: state.labels.filter((m: { id: string }) => task.label_ids.includes(m.id)).map((m: { name: string }) => m.name),
  }))
}, name)
async function listDialog(page: Page, phone: boolean) {
  if (phone) await act(page.getByRole('button', { name: 'Open menu' }), phone)
  await act(page.getByRole('button', { name: 'Board options' }).filter({ visible: true }), phone)
  await act(page.getByRole('button', { name: 'Add a list of tasks' }), phone)
  return page.getByRole('dialog', { name: 'Add a list of tasks' })
}
async function expectPreview(dialog: Locator, name: string) {
  const row = dialog.getByRole('list', { name: 'Added to “' + name + '”' })
  await expect(row).toContainText(person)
  await expect(row).toContainText(label)
  await expect(dialog.getByText('Left out', { exact: false })).toHaveCount(0)
}
export async function roundtrip(page: Page, phone: boolean) {
  if (phone) await page.setViewportSize({ width: 320, height: 720 })
  await expect.poll(() => page.evaluate(() => localStorage.getItem('stride-demo'))).not.toBeNull()
  await page.evaluate(({ title, person, label }) => {
    const state = JSON.parse(localStorage.getItem('stride-demo')!)
    state.members.push({ ...state.members[0], id: 'punct-person', name: person })
    state.labels.push({ ...state.labels[0], id: 'punct-label', name: label })
    // These are intentionally plausible wrong split names, so a silent match is detectable.
    for (const [i, name] of ['Smith', 'Jane'].entries()) state.members.push({ ...state.members[0], id: 'wrong-p' + i, name })
    for (const [i, name] of ['QA', '"Review"', 'R&D'].entries()) state.labels.push({ ...state.labels[0], id: 'wrong-l' + i, name })
    state.tasks.push({ ...state.tasks[0], id: 'punct-task', title, status: 'todo', description: null, assignee_ids: ['punct-person'], label_ids: ['punct-label'] })
    localStorage.setItem('stride-demo', JSON.stringify(state))
  }, { title, person, label })
  await page.reload()
  await expect(card(page, title)).toBeVisible()
  await act(page.getByRole('button', { name: 'List view' }), phone)
  await act(page.getByRole('button', { name: 'Select', exact: true }), phone)
  if (phone) await page.getByText(title, { exact: true }).tap()
  else await page.getByRole('checkbox', { name: title }).press('Space')
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    act(page.getByRole('button', { name: 'Export CSV' }), phone),
  ])
  const csv = await readFile((await download.path())!, 'utf8')
  expect(csv).toContain('"""Smith, Jane"""')
  expect(csv).toContain('"""QA; """"Review"""" | R&D"""')
  expect(csv).not.toContain('"wrong-')
  await page.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { value: undefined }) })
  await act(page.getByRole('button', { name: 'Share' }), phone)
  const share = page.getByRole('dialog', { name: 'Share link' })
  const link = await share.getByRole('textbox', { name: 'Share link' }).inputValue()
  expect(new URL(link).hash).toMatch(/^#add=[\w-]+$/)
  await act(share.getByRole('button', { name: 'Done' }), phone)
  await expect(share).toBeHidden()
  await page.goto(link)
  const preview = page.getByRole('dialog', { name: 'Shared with you' })
  await expectPreview(preview, title)
  await act(preview.getByRole('button', { name: 'Add 1 task' }), phone)
  await expect(preview).toBeHidden()
  const names = { people: [person], labels: [label] }
  expect(await persisted(page, title)).toEqual([names, names])
  const dialog = await listDialog(page, phone)
  await dialog.getByLabel('Your list').fill(csv)
  await expectPreview(dialog, title)
  await act(dialog.getByRole('button', { name: 'Add 1 task' }), phone)
  await expect(dialog).toBeHidden()
  expect(await persisted(page, title)).toEqual([names, names, names])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
}

export async function trelloNames(page: Page, phone: boolean) {
  if (phone) await page.setViewportSize({ width: 320, height: 720 })
  const name = 'Imported punctuation'
  const source = {
    lists: [{ id: 'l', name: 'To do', closed: false, pos: 1 }],
    labels: [{ id: 'a', name: label }],
    members: [{ id: 'm', fullName: person }],
    checklists: [],
    cards: [{ id: 'c', name, idList: 'l', idLabels: ['a'], idMembers: ['m'], closed: false }]
  }
  const dialog = await listDialog(page, phone)
  await dialog.locator('input[type=file]').setInputFiles({ name: 'trello.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(source)) })
  await expect(dialog.getByRole('status')).toContainText(person)
  await expect(dialog.getByRole('status')).toContainText(label)
  await act(dialog.getByRole('button', { name: 'Add 1 label and 1 person' }), phone)
  await expectPreview(dialog, name)
  await act(dialog.getByRole('button', { name: 'Add 1 task' }), phone)
  await expect(dialog).toBeHidden()
  await expect(card(page, name)).toBeVisible()
  expect(await persisted(page, name)).toEqual([{ people: [person], labels: [label] }])
}
