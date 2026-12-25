import { card, expect, test } from './helpers'

const title = 'Weekly digest email'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`notes show their formatting and stay editable (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme })
    await card(board, title).click()
    const panel = board.getByRole('dialog', { name: `Task: ${title}` })
    const box = panel.getByLabel('Add a description…')
    const edit = panel.getByRole('button', { name: 'Edit description' })
    await expect(panel.getByRole('listitem').filter({ hasText: 'Finished last week' })).toBeVisible()

    // Clicking the text edits it, and Escape puts it back.
    await panel.getByText('Sent every Monday morning').click()
    await expect(box).toBeFocused()
    await box.fill('Lost')
    await box.press('Escape')
    await expect(panel).toBeVisible()
    await expect(edit).toBeFocused()

    await edit.press('Enter')
    await expect(box).toBeFocused()
    await expect(box).toHaveValue(/\*\*Finished\*\* last week/)
    await box.fill('## Plan\nRead [the brief](https://example.com/brief) and `run it`\n1. First\n   - Inside')
    await box.press('ControlOrMeta+Enter')
    await expect(panel.getByRole('heading', { name: 'Plan' })).toBeVisible()
    const link = panel.getByRole('link', { name: 'the brief' })
    await expect(link).toHaveAttribute('href', 'https://example.com/brief')
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer nofollow')
    await expect(panel.getByRole('list', { name: 'Links' })).toHaveCount(0)

    await panel.getByRole('button', { name: 'Focus on this task' }).click()
    const focus = board.getByRole('dialog', { name: `Focus: ${title}` })
    await focus.getByRole('button', { name: 'Notes', exact: true }).click()
    await expect(focus.getByRole('heading', { name: 'Plan' })).toBeVisible()
    await board.reload() // The task stays open.
    await expect(panel.getByRole('heading', { name: 'Plan' })).toBeVisible()
  })
}

test('notes too long to save stay in the box', async ({ board }) => {
  await card(board, title).click()
  const panel = board.getByRole('dialog', { name: `Task: ${title}` })
  const checklist = panel.getByPlaceholder("Add or paste steps")
  await checklist.fill('One more step')
  await checklist.press('Enter')
  await panel.getByRole('button', { name: 'Edit description' }).click()
  const box = panel.getByLabel('Add a description…')
  await box.fill('**x** '.repeat(833))
  await box.press('ControlOrMeta+Enter')
  await expect(board.getByText('That’s too long')).toBeVisible()
  await expect(box).toHaveValue(/^\*\*x\*\*/)
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`literal code does not change task fields (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme })
    await card(board, title).press('Enter')
    const panel = board.getByRole('dialog', { name: `Task: ${title}` })
    await panel.getByRole('button', { name: 'Edit description' }).press('Enter')
    const box = panel.getByLabel('Add a description…')
    const example = '- [x] Example step\nTakes 2h\nSpent 1h\nRepeats every week\nWaiting on #example'
    await box.fill('```md\n' + example + '\n```\n\n- [ ] Actual step')
    await box.press('ControlOrMeta+Enter')
    await expect(panel.locator('pre')).toHaveText(example)
    await expect(panel.getByRole('button', { name: 'Time needed: Not set' })).toBeVisible()
    await expect(panel.getByRole('button', { name: 'Repeat: Never' })).toBeVisible()
    const checklist = panel.getByRole('region', { name: 'Checklist' })
    await expect(checklist.getByRole('checkbox')).toHaveCount(1)
    await checklist.getByRole('checkbox', { name: 'Actual step' }).press('Space')
    await expect(checklist.getByRole('checkbox', { name: 'Actual step' })).toBeChecked()
    await expect(panel.locator('pre')).toHaveText(example)
    await board.reload()
    await expect(panel.locator('pre')).toHaveText(example)
    await expect(checklist.getByRole('checkbox', { name: 'Actual step' })).toBeChecked()
  })
}
