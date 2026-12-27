import { useEffect, useState, type RefObject } from 'react'
import { cn } from '../../lib/cn'
import { STATUS_META } from '../../lib/constants'
import { STATUSES, type Status } from '../../lib/types'

interface ColumnTabsProps {
  /** The scrolling row of columns, one child per status. */
  row: RefObject<HTMLDivElement | null>
  counts: Record<Status, number>
  isFolded: (status: Status) => boolean
  onUnfold: (status: Status) => void
}

/** Phones show one column at a time. This says which, how full the others are, and jumps to them. */
export function ColumnTabs({ row, counts, isFolded, onUnfold }: ColumnTabsProps) {
  const [inView, setInView] = useState<readonly Status[]>([])

  useEffect(() => {
    const root = row.current
    if (!root) return
    const watcher = new IntersectionObserver(
      (entries) =>
        setInView((prev) => {
          const next = new Set(prev)
          for (const { target, intersectionRatio } of entries) {
            const status = STATUSES[[...root.children].indexOf(target)]
            if (intersectionRatio >= 0.6) next.add(status)
            else next.delete(status)
          }
          return [...next]
        }),
      { root, threshold: 0.6 },
    )
    for (const column of root.children) watcher.observe(column)
    return () => watcher.disconnect()
  }, [row])

  const go = (status: Status) => {
    if (isFolded(status)) onUnfold(status)
    // Wait for a folded column to get its full width, or there's nowhere to scroll to yet.
    requestAnimationFrame(() => {
      const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      row.current?.children[STATUSES.indexOf(status)]?.scrollIntoView({ block: 'nearest', inline: 'start', behavior: still ? 'instant' : 'smooth' })
    })
  }

  return (
    <nav aria-label="Columns" className="mx-4 mb-2 flex shrink-0 rounded-xl bg-surface-2 p-1 sm:hidden">
      {STATUSES.map((status) => {
        const current = inView.includes(status) && !isFolded(status)
        const { label, color } = STATUS_META[status]
        return (
          <button
            key={status}
            type="button"
            aria-current={current || undefined}
            onClick={() => go(status)}
            className={cn(
              'relative flex h-9 flex-auto items-center justify-center gap-1 rounded-lg text-[12.5px] font-medium whitespace-nowrap',
              current ? 'bg-surface text-ink shadow-card' : 'text-ink-2',
            )}
          >
            {label}
            <span className="text-ink-3 tabular max-[339px]:sr-only">
              {counts[status]}
              <span className="sr-only"> {counts[status] === 1 ? 'task' : 'tasks'}</span>
            </span>
            {current && <span className="absolute inset-x-3 bottom-0.5 h-0.5 rounded-full" style={{ backgroundColor: color }} aria-hidden />}
          </button>
        )
      })}
    </nav>
  )
}
