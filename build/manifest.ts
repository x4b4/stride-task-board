/** Only demo builds can handle the native share POST in their service worker. */
export function buildManifest(source: string, configured: boolean): string {
  const manifest: Record<string, unknown> = JSON.parse(source)
  delete manifest.share_target
  if (!configured) manifest.share_target = {
    action: 'share',
    method: 'POST',
    enctype: 'multipart/form-data',
    params: { title: 'title', text: 'text', url: 'url' },
  }
  return JSON.stringify(manifest, null, 2) + '\n'
}
