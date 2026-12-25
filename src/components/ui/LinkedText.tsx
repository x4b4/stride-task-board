import { linkify } from '../../lib/linkify'

/** Plain text with its web addresses as links. */
export function LinkedText({ text }: { text: string }) {
  return linkify(text).map((part, i) =>
    part.href ? (
      <a key={i} href={part.href} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-accent-ink underline underline-offset-2">
        {part.text}
      </a>
    ) : (
      part.text
    ),
  )
}
