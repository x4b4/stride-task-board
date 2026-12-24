/** Each open task has its own address, `#task=<id>`, so Back closes it and a reload keeps it open. */
const PREFIX = '#task='

export const taskHash = (id: string) => PREFIX + encodeURIComponent(id)

// A bookmark for this board, never a share token. Keep the demo mode choice,
// but not unrelated query parameters that may contain private information.
export function taskBookmark(currentUrl: string, id: string): string {
  const url = new URL(currentUrl)
  const demo = url.searchParams.has('demo')
  url.username = ''
  url.password = ''
  url.search = demo ? '?demo' : ''
  url.hash = taskHash(id)
  return url.href
}

/** The task an address points to, or null when it doesn't point to one. */
export function taskFromHash(hash: string): string | null {
  if (!hash.startsWith(PREFIX)) return null
  try {
    return decodeURIComponent(hash.slice(PREFIX.length)) || null
  } catch {
    return null
  }
}
