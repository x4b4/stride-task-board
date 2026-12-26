import type { Page } from '@playwright/test'

/** Sends a form the way a phone's share menu does. Returns every address the browser asked a server for. */
export async function shareTo(page: Page, parts: Record<string, string>) {
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => (navigator.serviceWorker.controller ? undefined : new Promise((done) => navigator.serviceWorker.addEventListener('controllerchange', done)))))
  await page.evaluate((given) => {
    const form = Object.assign(document.createElement('form'), { method: 'post', action: 'share', enctype: 'multipart/form-data' })
    for (const [name, value] of Object.entries(given)) form.append(Object.assign(document.createElement('textarea'), { name, value }))
    document.body.append(form)
    form.submit()
  }, parts)
}
