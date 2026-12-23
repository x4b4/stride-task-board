/** Each open task has its own address, `#task=<id>`, so Back closes it and a reload keeps it open. */
const PREFIX = '#task='

export const taskHash = (id: string) => PREFIX + encodeURIComponent(id)

/** The task an address points to, or null when it doesn't point to one. */
export function taskFromHash(hash: string): string | null {
  if (!hash.startsWith(PREFIX)) return null
  try {
    return decodeURIComponent(hash.slice(PREFIX.length)) || null
  } catch {
    return null
  }
}
