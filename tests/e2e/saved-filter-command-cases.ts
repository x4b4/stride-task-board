import AxeBuilder from '@axe-core/playwright'
import type { Locator, Page } from '@playwright/test'
import { card, expect } from './helpers'

export async function savedFilterCommand(board: Page, phone: boolean) {
  const act = (target: Locator) => phone ? target.tap() : target.press('Enter')
  const filter = board.getByRole('button', { name: /^Filter/ })
  const search = board.getByLabel('Search tasks').filter({ visible: true })
  const jump = async () => {
    if (phone) {
      await board.getByLabel('Open menu').tap()
      await board.getByRole('button', { name: /^Jump to/ }).tap()
    } else await board.keyboard.press('ControlOrMeta+k')
    return board.getByRole('combobox', { name: 'Search tasks and actions' })
  }
  const result = (name: string) => board.getByRole('option', { name: `Saved filter: ${name}`, exact: true })
  const dialog = board.getByRole('dialog', { name: 'Command menu' })

  await search.fill('Weekly')
  await act(filter)
  await board.getByRole('checkbox', { name: 'In Review', exact: true }).check()
  const name = board.getByLabel('Save current search and filters')
  await name.fill('Digest review')
  await act(board.getByRole('button', { name: 'Save', exact: true }))
  await expect(board.getByRole('button', { name: 'Digest review', exact: true })).toBeVisible()
  // Only disposable local demo preferences: create two unavailable presets like ones whose links were deleted.
  await board.evaluate(() => {
    const key = 'stride-saved-filters:demo-guest'
    const saved = JSON.parse(localStorage.getItem(key)!)
    const { filters } = saved[0]
    saved.push({ name: 'Missing person fixture', filters: { ...filters, memberIds: ['missing-person'] } })
    saved.push({ name: 'Missing label fixture', filters: { ...filters, labelIds: ['missing-label'] } })
    localStorage.setItem(key, JSON.stringify(saved))
  })
  await board.reload()
  await search.fill('Design')
  await expect(card(board, 'Design onboarding empty states')).toBeVisible()
  const command = await jump()
  await command.fill('Missing person fixture')
  await expect(result('Missing person fixture')).toHaveCount(0)
  await command.fill('Missing label fixture')
  await expect(result('Missing label fixture')).toHaveCount(0)
  await command.fill('review digest')
  const choice = result('Digest review')
  await expect(choice).toBeVisible()
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  expect((await new AxeBuilder({ page: board }).include('[aria-label="Command menu"]').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()).violations).toEqual([])
  if (!phone) {
    await expect(command).toHaveAttribute('aria-activedescendant', (await choice.getAttribute('id'))!)
    await command.press('Enter')
  } else await choice.tap()
  await expect(dialog).toHaveCount(0)
  await expect(search).toHaveValue('Weekly')
  await expect(board.getByRole('button', { name: 'Remove filter: In Review' })).toBeVisible()
  await expect(card(board, 'Weekly digest email')).toBeVisible()
  await expect(card(board, 'Design onboarding empty states')).toHaveCount(0)

  // A replaced or removed preset must not silently replace current filters from an old command menu.
  await search.fill('Design')
  for (const change of ['replace', 'remove']) {
    const stale = await jump()
    await stale.fill('saved filter digest review')
    await expect(choice).toBeVisible()
    const previous = await board.evaluate((change) => {
      const key = 'stride-saved-filters:demo-guest'
      const raw = localStorage.getItem(key)!
      const saved = JSON.parse(raw)
      if (change === 'replace') {
        saved.find((f: { name: string }) => f.name === 'Digest review').filters.search = 'Interview'
        localStorage.setItem(key, JSON.stringify(saved))
      } else localStorage.setItem(key, JSON.stringify(saved.filter((f: { name: string }) => f.name !== 'Digest review')))
      return raw
    }, change)
    if (phone) await choice.tap()
    else await stale.press('Enter')
    await expect(dialog).toHaveCount(0)
    await expect(search).toHaveValue('Design')
    await expect(board.getByText('Saved filter unavailable', { exact: true }).first()).toBeVisible()
    await board.evaluate((raw) => localStorage.setItem('stride-saved-filters:demo-guest', raw), previous)
  }

  await act(filter)
  await act(board.getByRole('button', { name: 'Remove saved filter: Digest review' }))
  await board.keyboard.press('Escape')
  const reopened = await jump()
  await reopened.fill('Digest review')
  await expect(result('Digest review')).toHaveCount(0)
  await expect(dialog.getByText(/Nothing matches/)).toBeVisible()
}
