import { Check, ChevronDown, Repeat as RepeatIcon, X } from 'lucide-react'
import { useRef, type ReactNode } from 'react'
import { PRIORITY_META, STATUS_META } from '../../lib/constants'
import { cn } from '../../lib/cn'
import { inDays } from '../../lib/dates'
import { toggleIn } from '../../lib/filters'
import { repeatLabel } from '../../lib/repeat'
import { PRIORITIES, REPEATS, STATUSES, type Label, type Priority, type Repeat, type Status, type TeamMember } from '../../lib/types'
import { Avatar } from '../ui/Avatar'
import { PriorityIcon, StatusIcon } from '../ui/Badges'
import { Popover } from '../ui/Popover'

export function FieldRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[96px_1fr] items-start gap-3 py-1">
      <span className="pt-[6px] text-[13px] text-ink-3">{label}</span>
      <div className="min-w-0">{children}</div>
    </div>
  )
}

const pillTrigger =
  'inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-[13.5px] font-medium text-ink transition-colors hover:bg-surface-2'

export function MenuItem({ selected, onClick, children }: { selected?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-9 w-full items-center gap-2 rounded-lg px-2 text-left text-[13.5px] text-ink hover:bg-surface-2"
    >
      {children}
      {selected && <Check className="ml-auto size-3.5 text-accent" />}
    </button>
  )
}

export function StatusPicker({ value, onChange }: { value: Status; onChange: (s: Status) => void }) {
  return (
    <Popover
      trigger={({ toggle }) => (
        <button type="button" onClick={toggle} className={pillTrigger}>
          <StatusIcon status={value} />
          {STATUS_META[value].label}
          <ChevronDown className="size-3.5 text-ink-3" />
        </button>
      )}
    >
      {(close) =>
        STATUSES.map((s) => (
          <MenuItem key={s} selected={s === value} onClick={() => (onChange(s), close())}>
            <StatusIcon status={s} />
            {STATUS_META[s].label}
          </MenuItem>
        ))
      }
    </Popover>
  )
}

export function RepeatPicker({ value, onChange }: { value: Repeat | undefined; onChange: (r: Repeat | undefined) => void }) {
  return (
    <Popover
      trigger={({ open, toggle }) => (
        <button type="button" onClick={toggle} aria-expanded={open} aria-label={`Repeat: ${value ? repeatLabel(value) : 'Never'}`} className={cn(pillTrigger, !value && 'text-ink-3')}>
          <RepeatIcon className="size-3.5 text-ink-3" />
          {value ? repeatLabel(value) : 'Never'}
          <ChevronDown className="size-3.5 text-ink-3" />
        </button>
      )}
    >
      {(close) =>
        [undefined, ...REPEATS].map((r) => (
          <MenuItem key={r ?? 'never'} selected={r === value} onClick={() => (onChange(r), close())}>
            {r ? repeatLabel(r) : 'Never'}
          </MenuItem>
        ))
      }
    </Popover>
  )
}

export function PriorityPicker({ value, onChange }: { value: Priority; onChange: (p: Priority) => void }) {
  return (
    <div role="radiogroup" aria-label="Priority" className="inline-flex rounded-lg bg-surface-2 p-0.5">
      {PRIORITIES.map((p) => (
        <button
          key={p}
          type="button"
          role="radio"
          aria-checked={p === value}
          onClick={() => onChange(p)}
          className={cn(
            'inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium transition-all',
            p === value ? 'bg-surface text-ink shadow-card' : 'text-ink-2 hover:text-ink',
          )}
        >
          <PriorityIcon priority={p} />
          {PRIORITY_META[p].label}
        </button>
      ))}
    </div>
  )
}

export function DateField({ value, onChange }: { value: string | null; onChange: (d: string | null) => void }) {
  const inputRef = useRef<HTMLInputElement>(null)
  // The button just pressed is about to disappear; keep focus in the form so shortcuts still work.
  const pick = (d: string | null) => {
    onChange(d)
    inputRef.current?.focus()
  }
  return (
    <div className="flex flex-wrap items-center gap-1">
      <input
        ref={inputRef}
        type="date"
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value || null)}
        aria-label="Due date"
        className={cn(
          'h-8 rounded-lg bg-transparent px-2 text-[13.5px] font-medium outline-none hover:bg-surface-2 focus:bg-surface-2 tabular',
          value ? 'text-ink' : 'text-ink-3',
        )}
      />
      {value ? (
        <button
          type="button"
          onClick={() => pick(null)}
          aria-label="Clear due date"
          className="inline-flex size-7 items-center justify-center rounded-lg text-ink-3 hover:bg-surface-2 hover:text-ink"
        >
          <X className="size-3.5" />
        </button>
      ) : (
        [
          { label: 'Today', days: 0 },
          { label: 'Tomorrow', days: 1 },
          { label: 'In a week', days: 7 },
        ].map((o) => (
          <button
            key={o.label}
            type="button"
            onClick={() => pick(inDays(o.days))}
            className="h-7 rounded-lg bg-surface-2 px-2.5 text-[12.5px] font-medium text-ink-2 transition-colors hover:text-ink"
          >
            {o.label}
          </button>
        ))
      )}
    </div>
  )
}

export function MemberPicker({
  members,
  value,
  onChange,
}: {
  members: TeamMember[]
  value: string[]
  onChange: (ids: string[]) => void
}) {
  if (members.length === 0) return <p className="pt-[6px] text-[13px] text-ink-3">Add team members from the sidebar.</p>
  return (
    <div className="flex flex-wrap gap-1.5">
      {members.map((m) => {
        const on = value.includes(m.id)
        return (
          <button
            key={m.id}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(toggleIn(value, m.id))}
            className={cn(
              'inline-flex h-8 items-center gap-1.5 rounded-full border pr-2.5 pl-1 text-[13px] font-medium transition-colors',
              on ? 'border-accent/40 bg-accent-soft text-accent-ink' : 'border-line text-ink-2 hover:border-line-strong hover:text-ink',
            )}
          >
            <Avatar member={m} size={24} />
            {m.name}
          </button>
        )
      })}
    </div>
  )
}

export function LabelPicker({
  labels,
  value,
  onChange,
}: {
  labels: Label[]
  value: string[]
  onChange: (ids: string[]) => void
}) {
  if (labels.length === 0) return <p className="pt-[6px] text-[13px] text-ink-3">Create labels from the sidebar.</p>
  return (
    <div className="flex flex-wrap gap-1.5">
      {labels.map((l) => {
        const on = value.includes(l.id)
        return (
          <button
            key={l.id}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(toggleIn(value, l.id))}
            className={cn(
              'inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-[13px] font-medium transition-colors',
              on ? 'border-transparent text-ink' : 'border-line text-ink-2 hover:border-line-strong hover:text-ink',
            )}
            style={on ? { backgroundColor: `${l.color}22`, boxShadow: `inset 0 0 0 1px ${l.color}66` } : undefined}
          >
            <span className="size-2 rounded-full" style={{ backgroundColor: l.color }} />
            {l.name}
          </button>
        )
      })}
    </div>
  )
}
