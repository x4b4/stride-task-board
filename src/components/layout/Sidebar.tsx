import { Moon, Plus, RefreshCw, Sun, X } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { useCreateLabel, useCreateMember, useDeleteLabel, useDeleteMember, useLabels, useMembers } from '../../hooks/queries'
import { useGuestSession, useUser } from '../../hooks/useGuestSession'
import { useTheme } from '../../hooks/useTheme'
import { SWATCHES } from '../../lib/constants'
import { cn } from '../../lib/cn'
import { getDueState } from '../../lib/dates'
import type { Filters, Task } from '../../lib/types'
import { Avatar } from '../ui/Avatar'
import { IconButton } from '../ui/Button'

interface SidebarProps {
  tasks: Task[]
  filters: Filters
  onFiltersChange: (f: Filters) => void
  onClose?: () => void
}

export function Sidebar({ tasks, filters, onFiltersChange, onClose }: SidebarProps) {
  return (
    <div className="flex h-full flex-col bg-sidebar">
      <div className="flex h-14 shrink-0 items-center gap-2.5 px-4">
        <Logo />
        <span className="text-[15px] font-semibold tracking-[-0.01em]">Stride</span>
        {onClose && (
          <IconButton label="Close menu" className="ml-auto" onClick={onClose}>
            <X className="size-4" />
          </IconButton>
        )}
      </div>

      <div className="scrollbar-thin min-h-0 flex-1 space-y-6 overflow-y-auto px-3 pt-2 pb-4">
        <Stats tasks={tasks} />
        <TeamSection filters={filters} onFiltersChange={onFiltersChange} />
        <LabelSection filters={filters} onFiltersChange={onFiltersChange} />
      </div>

      <GuestFooter />
    </div>
  )
}

export function Logo({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="8" fill="var(--accent)" />
      <rect x="7" y="8" width="5" height="16" rx="2" fill="#fff" />
      <rect x="13.5" y="8" width="5" height="11" rx="2" fill="#fff" opacity=".8" />
      <rect x="20" y="8" width="5" height="7" rx="2" fill="#fff" opacity=".6" />
    </svg>
  )
}

function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-1.5 flex h-6 items-center px-2">
      <h3 className="text-[11.5px] font-semibold tracking-[0.04em] text-ink-3 uppercase">{children}</h3>
      <div className="ml-auto">{action}</div>
    </div>
  )
}

// ---------------------------------------------------------------- stats

function Stats({ tasks }: { tasks: Task[] }) {
  const total = tasks.length
  const done = tasks.filter((t) => t.status === 'done').length
  const overdue = tasks.filter((t) => t.due_date && getDueState(t.due_date, t.status) === 'overdue').length
  const dueSoon = tasks.filter((t) => {
    const s = t.due_date && getDueState(t.due_date, t.status)
    return s === 'today' || s === 'soon'
  }).length
  const pct = total ? Math.round((done / total) * 100) : 0

  return (
    <section aria-label="Board summary">
      <SectionTitle>Overview</SectionTitle>
      <div className="rounded-xl bg-surface p-3 shadow-card">
        <div className="flex items-baseline justify-between">
          <span className="text-[12.5px] text-ink-2">Completed</span>
          <span className="text-[12.5px] font-medium tabular">
            {done}/{total} · {pct}%
          </span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-success transition-[width] duration-500" style={{ width: `${pct}%` }} />
        </div>
        <dl className="mt-3 grid grid-cols-3 gap-2">
          <Stat label="Total" value={total} />
          <Stat label="Due soon" value={dueSoon} tone={dueSoon ? 'warning' : undefined} />
          <Stat label="Overdue" value={overdue} tone={overdue ? 'danger' : undefined} />
        </dl>
      </div>
    </section>
  )
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: 'warning' | 'danger' }) {
  return (
    <div className="rounded-lg bg-surface-2/70 px-2 py-1.5">
      <dt className="text-[11px] text-ink-3">{label}</dt>
      <dd className={cn('text-[17px] font-semibold tabular', tone === 'danger' && 'text-danger', tone === 'warning' && 'text-warning')}>
        {value}
      </dd>
    </div>
  )
}

// ---------------------------------------------------------------- team & labels

function toggleIn(list: string[], id: string) {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id]
}

function TeamSection({ filters, onFiltersChange }: Pick<SidebarProps, 'filters' | 'onFiltersChange'>) {
  const { data: members = [], isPending } = useMembers()
  const create = useCreateMember()
  const remove = useDeleteMember()
  const [adding, setAdding] = useState(false)

  return (
    <section aria-label="Team">
      <SectionTitle
        action={
          <IconButton label="Add team member" className="size-6" onClick={() => setAdding(true)}>
            <Plus className="size-3.5" />
          </IconButton>
        }
      >
        Team
      </SectionTitle>
      {isPending ? (
        <ListSkeleton />
      ) : (
        <ul className="space-y-px">
          {members.map((m) => {
            const active = filters.memberIds.includes(m.id)
            return (
              <SidebarRow
                key={m.id}
                active={active}
                onClick={() => onFiltersChange({ ...filters, memberIds: toggleIn(filters.memberIds, m.id) })}
                onRemove={() => {
                  onFiltersChange({ ...filters, memberIds: filters.memberIds.filter((x) => x !== m.id) })
                  remove.mutate(m.id)
                }}
                removeLabel={`Remove ${m.name}`}
                title={active ? `Showing ${m.name}'s tasks — click to clear` : `Show only ${m.name}'s tasks`}
              >
                <Avatar member={m} size={20} />
                <span className="truncate">{m.name}</span>
              </SidebarRow>
            )
          })}
          {members.length === 0 && !adding && <EmptyHint onClick={() => setAdding(true)}>Add your first teammate</EmptyHint>}
        </ul>
      )}
      {adding && (
        <InlineCreate
          placeholder="Name"
          maxLength={60}
          defaultColor={SWATCHES[members.length % SWATCHES.length]}
          onSubmit={(name, color) => create.mutate({ name, color })}
          onDone={() => setAdding(false)}
        />
      )}
    </section>
  )
}

function LabelSection({ filters, onFiltersChange }: Pick<SidebarProps, 'filters' | 'onFiltersChange'>) {
  const { data: labels = [], isPending } = useLabels()
  const create = useCreateLabel()
  const remove = useDeleteLabel()
  const [adding, setAdding] = useState(false)

  return (
    <section aria-label="Labels">
      <SectionTitle
        action={
          <IconButton label="Create label" className="size-6" onClick={() => setAdding(true)}>
            <Plus className="size-3.5" />
          </IconButton>
        }
      >
        Labels
      </SectionTitle>
      {isPending ? (
        <ListSkeleton />
      ) : (
        <ul className="space-y-px">
          {labels.map((l) => {
            const active = filters.labelIds.includes(l.id)
            return (
              <SidebarRow
                key={l.id}
                active={active}
                onClick={() => onFiltersChange({ ...filters, labelIds: toggleIn(filters.labelIds, l.id) })}
                onRemove={() => {
                  onFiltersChange({ ...filters, labelIds: filters.labelIds.filter((x) => x !== l.id) })
                  remove.mutate(l.id)
                }}
                removeLabel={`Delete label ${l.name}`}
                title={active ? `Filtering by ${l.name} — click to clear` : `Filter by ${l.name}`}
              >
                <span className="mx-[5px] size-2.5 rounded-full" style={{ backgroundColor: l.color }} />
                <span className="truncate">{l.name}</span>
              </SidebarRow>
            )
          })}
          {labels.length === 0 && !adding && <EmptyHint onClick={() => setAdding(true)}>Create a label like “Bug”</EmptyHint>}
        </ul>
      )}
      {adding && (
        <InlineCreate
          placeholder="Label name"
          maxLength={30}
          defaultColor={SWATCHES[(labels.length + 4) % SWATCHES.length]}
          onSubmit={(name, color) => create.mutate({ name, color })}
          onDone={() => setAdding(false)}
        />
      )}
    </section>
  )
}

function SidebarRow({
  active,
  onClick,
  onRemove,
  removeLabel,
  title,
  children,
}: {
  active: boolean
  onClick: () => void
  onRemove: () => void
  removeLabel: string
  title: string
  children: ReactNode
}) {
  return (
    <li className="group relative">
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        title={title}
        className={cn(
          'flex h-8 w-full items-center gap-2 rounded-md px-2 pr-8 text-left text-[13px] transition-colors',
          active ? 'bg-accent-soft font-medium text-accent-ink' : 'text-ink-2 hover:bg-surface-2 hover:text-ink',
        )}
      >
        {children}
      </button>
      <button
        type="button"
        onClick={onRemove}
        aria-label={removeLabel}
        title={removeLabel}
        className="absolute top-1/2 right-1 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded text-ink-3 opacity-0 transition-opacity group-hover:opacity-100 hover:bg-surface-2 hover:text-danger focus:opacity-100"
      >
        <X className="size-3.5" />
      </button>
    </li>
  )
}

function EmptyHint({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className="flex h-8 w-full items-center gap-2 rounded-md border border-dashed border-line-strong px-2 text-[12.5px] text-ink-3 hover:border-accent/50 hover:text-accent-ink"
      >
        <Plus className="size-3.5" /> {children}
      </button>
    </li>
  )
}

function ListSkeleton() {
  return (
    <div className="space-y-2 px-2 py-1">
      {[70, 55, 62].map((w) => (
        <div key={w} className="flex items-center gap-2">
          <div className="skeleton size-5 rounded-full" />
          <div className="skeleton h-3 rounded" style={{ width: `${w}%` }} />
        </div>
      ))}
    </div>
  )
}

function InlineCreate({
  placeholder,
  maxLength,
  defaultColor,
  onSubmit,
  onDone,
}: {
  placeholder: string
  maxLength: number
  defaultColor: string
  onSubmit: (name: string, color: string) => void
  onDone: () => void
}) {
  const [name, setName] = useState('')
  const [color, setColor] = useState(defaultColor)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const value = name.trim()
    if (value) onSubmit(value, color)
    onDone()
  }
  return (
    <form onSubmit={submit} className="mt-1.5 rounded-lg bg-surface p-2 shadow-card">
      <input
        autoFocus
        value={name}
        maxLength={maxLength}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation()
            onDone()
          }
        }}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-7 w-full rounded-md bg-surface-2 px-2 text-[13px] outline-none placeholder:text-ink-3"
      />
      <div className="mt-2 flex items-center gap-1" role="radiogroup" aria-label="Colour">
        {SWATCHES.map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={c === color}
            aria-label={c}
            onClick={() => setColor(c)}
            className={cn('size-4 rounded-full transition-transform hover:scale-110', c === color && 'ring-2 ring-offset-2 ring-offset-surface')}
            style={{ backgroundColor: c, ['--tw-ring-color' as string]: c }}
          />
        ))}
      </div>
      <div className="mt-2 flex justify-end gap-1">
        <button type="button" onClick={onDone} className="h-6 rounded px-2 text-[12px] text-ink-2 hover:bg-surface-2">
          Cancel
        </button>
        <button type="submit" disabled={!name.trim()} className="h-6 rounded bg-accent px-2 text-[12px] font-medium text-white disabled:opacity-50">
          Add
        </button>
      </div>
    </form>
  )
}

// ---------------------------------------------------------------- footer

function GuestFooter() {
  const user = useUser()
  const { startNewGuest } = useGuestSession()
  const { theme, toggle } = useTheme()
  return (
    <div className="flex shrink-0 items-center gap-2 border-t border-line px-3 py-2.5">
      <span className="inline-flex size-7 items-center justify-center rounded-full bg-surface-2 text-[11px] font-semibold text-ink-2">G</span>
      <div className="min-w-0 leading-tight">
        <p className="text-[12.5px] font-medium">Guest</p>
        <p className="truncate font-mono text-[11px] text-ink-3" title={`Guest user id ${user.id}`}>
          {user.id.slice(0, 8)}
        </p>
      </div>
      <div className="ml-auto flex">
        <IconButton label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} onClick={toggle}>
          {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </IconButton>
        <IconButton
          label="Start a new guest session (your current board stays with the old guest)"
          onClick={() => {
            if (confirm('Start a new guest session? You’ll get a fresh starter board and lose access to this one.')) {
              void startNewGuest()
            }
          }}
        >
          <RefreshCw className="size-4" />
        </IconButton>
      </div>
    </div>
  )
}
