import { useSearchWords } from '../../hooks/useSearchWords'
import { cn } from '../../lib/cn'
import { markParts, matchedLine } from '../../lib/searchMatch'
import type { SearchTask } from '../../lib/taskSearch'

/** Text with the searched words marked. */
export function Marked({ text }: { text: string }) {
  const words = useSearchWords()
  if (words.length === 0) return text
  return markParts(text, words).map((part, i) => (part.hit ? <mark key={i} className="rounded-[3px] bg-mark text-inherit">{part.text}</mark> : part.text))
}

/** The line that made a task match, when its title doesn't say. */
export function MatchedLine({ task, className }: { task: SearchTask; className?: string }) {
  const line = matchedLine(task, useSearchWords())
  return line && <p className={cn('text-[12.5px] leading-snug break-words text-ink-2', className)}><Marked text={line} /></p>
}
