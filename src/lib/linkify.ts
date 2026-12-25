export type TextPart = { text: string; href?: string }

/** Split text into plain parts and http(s) links. Punctuation that ends a sentence stays outside the link. */
export function linkify(text: string): TextPart[] {
  const parts: TextPart[] = []
  let last = 0
  for (const m of text.matchAll(/https?:\/\/[^\s<>"]+/g)) {
    let url = m[0].replace(/[.,;:!?'’”]+$/, '')
    // "(see https://a.com)" — drop the bracket unless the address itself opened one.
    if (url.endsWith(')') && !url.includes('(')) url = url.slice(0, -1).replace(/[.,;:!?]+$/, '')
    // Don't turn an address with misleading credentials, ambiguous separators or
    // directional overrides into a clickable shortcut. Keep the original text.
    if (!URL.canParse(url) || /^https?:\/\/\//.test(url) || /[\\\u202a-\u202e\u2066-\u2069]/u.test(url)) continue
    const parsed = new URL(url)
    if (parsed.username || parsed.password) continue
    if (m.index > last) parts.push({ text: text.slice(last, m.index) })
    parts.push({ text: url, href: url })
    last = m.index + url.length
  }
  if (last < text.length) parts.push({ text: text.slice(last) })
  return parts
}

/** Each address in the text once, with a short name to show for it. */
export function linksIn(text: string): { href: string; name: string }[] {
  const hrefs = new Set(linkify(text).flatMap((part) => part.href ?? []))
  return [...hrefs].map((href) => ({ href, name: href.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '') }))
}
