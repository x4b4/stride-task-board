import { CalendarDays, Check } from 'lucide-react'
import { PRIORITY_META, STATUS_META } from '../../lib/constants'
import { cn } from '../../lib/cn'
import { formatDue, getDueState, type DueState } from '../../lib/dates'
import type { Label, Priority, Status } from '../../lib/types'

export function StatusIcon({ status, size = 14 }: { status: Status; size?: number }) {
  const { color } = STATUS_META[status]
  // A ring that fills up as work progresses — readable even without colour.
  const fill = { todo: 0, in_progress: 0.5, in_review: 0.75, done: 1 }[status]
  const r = 5
  const c = 2 * Math.PI * r
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" aria-hidden className="shrink-0">
      <circle cx="7" cy="7" r="6" fill="none" stroke={color} strokeWidth="1.5" strokeDasharray={status === 'todo' ? '2.2 1.6' : undefined} />
      {status === 'done' ? (
        <>
          <circle cx="7" cy="7" r="6" fill={color} />
          <path d="M4.3 7.2 6.1 9l3.6-3.8" fill="none" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : (
        fill > 0 && (
          <circle
            cx="7" cy="7" r={r / 2} fill="none" stroke={color} strokeWidth={r}
            strokeDasharray={`${(c / 2) * fill} ${c}`} transform="rotate(-90 7 7)"
          />
        )
      )}
    </svg>
  )
}

export function PriorityIcon({ priority, className }: { priority: Priority; className?: string }) {
  const { bars, color, label } = PRIORITY_META[priority]
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" className={cn('shrink-0', className)} role="img" aria-label={`${label} priority`}>
      <title>{`${label} priority`}</title>
      {[0, 1, 2].map((i) => (
        <rect
          key={i} x={1.5 + i * 4} y={9 - i * 3} width="3" height={3 + i * 3} rx="1"
          fill={i < bars ? color : 'var(--line-strong)'}
        />
      ))}
    </svg>
  )
}

const dueStyles: Record<DueState, string> = {
  overdue: 'bg-danger-soft text-danger',
  today: 'bg-warning-soft text-warning',
  soon: 'bg-warning-soft text-warning',
  later: 'text-ink-3',
  done: 'text-ink-3 line-through decoration-ink-3/50',
}

export function DueBadge({ due, status }: { due: string; status: Status }) {
  const state = getDueState(due, status)
  const text = formatDue(due)
  return (
    <span
      className={cn('inline-flex h-5 items-center gap-1 rounded-md px-1.5 text-[12px] font-medium tabular', dueStyles[state])}
      title={state === 'overdue' ? `Overdue — was due ${text}` : `Due ${text}`}
    >
      {status === 'done' ? <Check className="size-3" /> : <CalendarDays className="size-3" />}
      {state === 'overdue' ? `Overdue · ${text}` : text}
    </span>
  )
}

export function LabelPill({ label, className }: { label: Pick<Label, 'name' | 'color'>; className?: string }) {
  return (
    <span
      className={cn('inline-flex h-5 items-center gap-1.5 rounded-full border border-line px-2 text-[11.5px] font-medium text-ink-2', className)}
    >
      <span className="size-1.5 rounded-full" style={{ backgroundColor: label.color }} />
      {label.name}
    </span>
  )
}
