import type { Block, Inline } from '../../lib/markdown'
import { cn } from '../../lib/cn'

const TAGS = { strong: 'strong', em: 'em', del: 'del' } as const

function Words({ parts }: { parts: Inline[] }) {
  return parts.map((part, i) => {
    if (!('kind' in part)) {
      return part.href ? (
        <a key={i} href={part.href} title={part.href} target="_blank" rel="noopener noreferrer nofollow" className="text-accent-ink underline underline-offset-2">
          {part.text}
        </a>
      ) : (
        part.text
      )
    }
    if (part.kind === 'code') return <code key={i} className="rounded bg-surface-2 px-1 py-px font-mono text-[0.9em]">{part.text}</code>
    const Tag = TAGS[part.kind]
    return <Tag key={i} className={part.kind === 'strong' ? 'font-semibold text-ink' : undefined}><Words parts={part.parts} /></Tag>
  })
}

function Item({ block }: { block: Block }) {
  if (block.kind === 'code') return <pre className="overflow-x-auto rounded-lg bg-surface-2 px-3 py-2 font-mono text-[0.9em]" tabIndex={0}>{block.text}</pre>
  if (block.kind === 'list') {
    const Tag = block.ordered ? 'ol' : 'ul'
    return (
      <Tag start={block.ordered && block.start !== 1 ? block.start : undefined} className={cn('space-y-0.5 pl-5 marker:text-ink-3', block.ordered ? 'list-decimal' : 'list-disc')}>
        {block.items.map((item, i) => (
          <li key={i}>
            <Words parts={item.parts} />
            {item.lists.map((list, j) => <Item key={j} block={list} />)}
          </li>
        ))}
      </Tag>
    )
  }
  const words = <Words parts={block.parts} />
  if (block.kind === 'heading') return <h4 className="font-display text-[1.1em] font-bold text-ink not-first:pt-1">{words}</h4>
  if (block.kind === 'quote') return <blockquote className="border-l-2 border-line-strong pl-3 whitespace-pre-wrap">{words}</blockquote>
  return <p className="whitespace-pre-wrap">{words}</p>
}

/** Notes with their headings, lists, links and emphasis. */
export function FormattedText({ blocks, className }: { blocks: Block[]; className?: string }) {
  return <div className={cn('space-y-2 [overflow-wrap:anywhere]', className)}>{blocks.map((block, i) => <Item key={i} block={block} />)}</div>
}
