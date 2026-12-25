import { expect, test } from './helpers'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`focus notes fit a narrow phone (${colorScheme})`, async ({ board }) => {
    await board.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await board.setViewportSize({ width: 320, height: 650 })
    const title = 'Design onboarding empty states'
    await board.getByText(title, { exact: true }).tap()
    const details = board.getByRole('dialog', { name: `Task: ${title}` })
    const description = details.getByLabel('Add a description…')
    const long = 'https://example.com/' + 'longsegment'.repeat(25)
    const text = `Read the notes first.\n${long}`
    await description.fill(text)
    await description.blur()
    await details.getByRole('button', { name: 'Focus on this task' }).tap()
    const focus = board.getByRole('dialog', { name: `Focus: ${title}` })
    const notes = focus.getByRole('button', { name: 'Notes', exact: true })
    await expect(notes).toHaveAttribute('aria-expanded', 'false')
    expect((await notes.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    await notes.tap()
    await expect(notes).toHaveAttribute('aria-expanded', 'true')
    const link = focus.getByRole('link', { name: long })
    await expect(link).toBeVisible()
    expect(await focus.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
    expect((await link.boundingBox())!.x + (await link.boundingBox())!.width).toBeLessThanOrEqual(320)
    await focus.getByRole('checkbox').last().tap()
    await expect(focus.getByRole('checkbox').last()).toBeChecked()
    await notes.tap()
    await expect(link).toHaveCount(0)
    await focus.getByRole('button', { name: 'Close' }).tap()
    await expect(description).toHaveValue(text)
  })
}
