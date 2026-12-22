export type TextPart = { text: string; href?: string }

/** Split text into plain parts and http(s) links. Punctuation that ends a sentence stays outside the link. */
export function linkify(text: string): TextPart[] {
  const parts: TextPart[] = []
  let last = 0
  for (const m of text.matchAll(/https?:\/\/[^\s<>"]+/g)) {
    let url = m[0].replace(/[.,;:!?'’”]+$/, '')
    // "(see https://a.com)" — drop the bracket unless the address itself opened one.
    if (url.endsWith(')') && !url.includes('(')) url = url.slice(0, -1).replace(/[.,;:!?]+$/, '')
    if (!URL.canParse(url)) continue
    if (m.index > last) parts.push({ text: text.slice(last, m.index) })
    parts.push({ text: url, href: url })
    last = m.index + url.length
  }
  if (last < text.length) parts.push({ text: text.slice(last) })
  return parts
}
