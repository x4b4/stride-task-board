import { column, expect, test } from './helpers'
import { shareTo } from './share-to-stride'

test('a page shared from another app becomes a task once you say so', async ({ board, context }) => {
  const manifest = await board.evaluate(async () => (await fetch(document.querySelector<HTMLLinkElement>('link[rel="manifest"]')!.href)).json())
  expect(manifest.share_target).toEqual({
    action: 'share', method: 'POST', enctype: 'multipart/form-data',
    params: { title: 'title', text: 'text', url: 'url' },
  })
  const asked: string[] = []
  context.on('request', (r) => { if (!r.serviceWorker() && r.method() === 'GET') asked.push(r.url()) })
  await shareTo(board, { title: 'Best hikes', text: 'https://example.com/hikes' })
  const form = board.getByRole('dialog', { name: 'Create task' })
  await expect(form.getByLabel('Task title')).toHaveValue('Best hikes')
  await expect(form.getByLabel('Description')).toHaveValue('https://example.com/hikes')
  expect(new URL(board.url()).hash).toBe('')
  expect(asked.some((url) => url.split('#')[0].includes('hikes'))).toBe(false)
  await expect(column(board, 'To Do').getByText('Best hikes')).toHaveCount(0)
  await form.getByRole('button', { name: /Create task/ }).click()
  await expect(column(board, 'To Do').getByText('Best hikes')).toBeVisible()
  await board.reload()
  await expect(column(board, 'To Do').getByText('Best hikes')).toBeVisible()
  await expect(board.getByRole('dialog')).toHaveCount(0)
})

test('sharing works without internet', async ({ board, context }) => {
  await board.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await context.setOffline(true)
  await shareTo(board, { text: 'Call the plumber' })
  await expect(board.getByLabel('Task title')).toHaveValue('Call the plumber')
})

test('the app icon’s New task opens an empty task, and Install shows only when offered', async ({ board }) => {
  await board.evaluate(() => { location.hash = '#new' })
  await expect(board.getByLabel('Task title')).toHaveValue('')
  await board.getByRole('button', { name: 'Cancel' }).click()

  const options = board.getByRole('button', { name: 'Board options' })
  const install = board.getByRole('button', { name: 'Install Stride' })
  await options.click()
  await expect(board.getByRole('button', { name: 'Save a backup' })).toBeVisible()
  await expect(install).toHaveCount(0)
  await board.evaluate(() => {
    const offer = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: async () => { document.documentElement.dataset.asked = 'yes' } })
    window.dispatchEvent(offer)
  })
  await install.click()
  await expect(board.locator('html')).toHaveAttribute('data-asked', 'yes')
  await options.click()
  await expect(install).toHaveCount(0)
})
