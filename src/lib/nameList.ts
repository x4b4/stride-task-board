/** Names in one spreadsheet cell. Quote only names that contain list punctuation. */
export function joinNames(names: string[]): string {
  return names.map(name => /[;,|"]/.test(name) || /^'(?=\s*[=+\-@＝＋－＠])/u.test(name) ? '"' + name.replaceAll('"', '""') + '"' : name).join('; ')
}

/** The ordinary comma, semicolon and pipe lists still work; quoted entries keep their punctuation. */
export function splitNames(text: string): { name: string; exact: boolean }[] {
  const names: { name: string; exact: boolean }[] = []
  let rest = text.trim()
  while (rest) {
    const quoted = /^"((?:[^"]|"")*)"\s*(?=[;,|]|$)/.exec(rest)
    const end = rest.search(/[;,|]/)
    const name = (quoted ? quoted[1].replaceAll('""', '"') : end < 0 ? rest : rest.slice(0, end)).trim()
    if (name) names.push({ name, exact: !!quoted })
    rest = (quoted ? rest.slice(quoted[0].length + 1) : end < 0 ? '' : rest.slice(end + 1)).trimStart()
  }
  return names
}

/** Quoted names are literal identifiers, not shorthand prefixes. */
export const exactName = (name: string) => name.normalize('NFC').trim().toLowerCase()

export function findExactName<T extends { name: string }>(items: T[], name: string): T | undefined {
  const matches = items.filter(item => exactName(item.name) === exactName(name))
  return matches.length === 1 ? matches[0] : undefined
}
