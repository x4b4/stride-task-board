import { CalendarDays, Check } from 'lucide-react'
import type { ReactNode } from 'react'
import { PRIORITY_META, STATUS_META } from '../../lib/constants'
import { cn } from '../../lib/cn'
import { formatDue, getDueState, type DueState } from '../../lib/dates'
import type { Point, TaskPart } from '../../lib/menuPlace'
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
  later: 'bg-surface-2 text-ink-2',
  done: 'text-ink-3',
}

export function DueBadge({ due, status, onPick }: { due: string; status: Status; /** Makes it a button that changes the date. */ onPick?: (at: Point) => void }) {
  const state = getDueState(due, status)
  const date = formatDue(due)
  const text = state === 'overdue' ? `Overdue · ${date}` : date
  const title = state === 'overdue' ? `Overdue — was due ${date}` : `Due ${date}`
  const look = cn('inline-flex h-5 items-center gap-1 rounded-md px-1.5 text-[12px] font-medium tabular', dueStyles[state])
  const inside = (
    <>
      {status === 'done' ? <Check className="size-3" aria-hidden /> : <CalendarDays className="size-3" aria-hidden />}
      {text}
    </>
  )
  // A finished task's date is history, so it stays plain.
  if (!onPick || status === 'done') {
    return <span className={look} title={title}>{inside}</span>
  }
  return (
    <PartButton part="due" label={`${text}. Change due date`} title={title} onPick={onPick} className={cn(look, 'pointer-coarse:after:-inset-y-3')}>
      {inside}
    </PartButton>
  )
}

/** Something shown on a task that opens its own choices when clicked. */
export function PartButton({ part, label, title, onPick, className, children }: { part: TaskPart; /** Left out when the content says it. */ label?: string; title?: string; onPick: (at: Point) => void; className?: string; children: ReactNode }) {
  return (
    <button
      type="button"
      data-part={part}
      aria-label={label}
      aria-haspopup="dialog"
      title={title}
      // A press still reaches the card, so it can be dragged from here too.
      onClick={(e) => {
        e.stopPropagation()
        const box = e.currentTarget.getBoundingClientRect()
        onPick({ x: box.left, y: box.bottom })
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') e.stopPropagation()
      }}
      className={cn('relative z-10 hover:ring-1 hover:ring-current/50 pointer-coarse:after:absolute pointer-coarse:after:inset-x-0', className)}
    >
      {children}
    </button>
  )
}

/** The priority bars, as a button that changes them. */
export function PriorityButton({ priority, onPick }: { priority: Priority; onPick?: (at: Point) => void }) {
  if (!onPick) return <PriorityIcon priority={priority} />
  return (
    <PartButton part="priority" label={`${PRIORITY_META[priority].label} priority. Change priority`} onPick={onPick} className="-m-[5px] inline-flex shrink-0 rounded-md p-[5px] text-ink-3 pointer-coarse:after:-inset-y-2.5 pointer-coarse:after:-left-2">
      <PriorityIcon priority={priority} />
    </PartButton>
  )
}

export function LabelPill({ label, className }: { label: Pick<Label, 'name' | 'color'>; className?: string }) {
  return (
    <span
      className={cn('label-tint inline-flex h-5 max-w-full items-center truncate rounded-md px-1.5 text-[11.5px] font-semibold', className)}
      style={{ ['--label' as string]: label.color }}
    >
      {label.name}
    </span>
  )
}

/** A label where there's no room for its name. */
export function LabelDot({ label }: { label: Pick<Label, 'name' | 'color'> }) {
  return <span role="img" aria-label={label.name} title={label.name} className="size-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: label.color }} />
}

/** The status ring as a button: one click completes a task or reopens it. */
export function CompleteButton({ status, title, onToggle, size = 18 }: { status: Status; title: string; onToggle: () => void; size?: number }) {
  const done = status === 'done'
  // The card around this button starts a drag on press and opens on click, so keep both from hearing about it.
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation()
  return (
    <button
      type="button"
      aria-label={done ? `Reopen “${title}”` : `Mark “${title}” as done`}
      title={done ? 'Reopen' : 'Mark as done'}
      onClick={(e) => (e.stopPropagation(), onToggle())}
      onKeyDown={stop}
      onMouseDown={stop}
      onTouchStart={stop}
      className="group/check -m-1.5 inline-flex shrink-0 rounded-full p-1.5"
    >
      <span className="relative inline-flex">
        <StatusIcon status={status} size={size} />
        {!done && (
          <span className="absolute inset-0 inline-flex scale-75 items-center justify-center rounded-full bg-[#1F9D6B] text-white opacity-0 transition duration-150 group-hover/check:scale-100 group-hover/check:opacity-100 group-focus-visible/check:scale-100 group-focus-visible/check:opacity-100">
            <Check className="size-3" strokeWidth={3} />
          </span>
        )}
      </span>
    </button>
  )
}
