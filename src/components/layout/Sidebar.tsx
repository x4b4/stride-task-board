import { Keyboard, Moon, Plus, RotateCcw, Search, Sun, X } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { useCreateLabel, useCreateMember, useDeleteLabel, useDeleteMember, useLabels, useMembers } from '../../hooks/queries'
import { useGuestSession } from '../../hooks/useGuestSession'
import { useTheme } from '../../hooks/useTheme'
import { DUE_META, STATUS_META, SWATCHES } from '../../lib/constants'
import { cn } from '../../lib/cn'
import { matchesDue, toggleIn } from '../../lib/filters'
import { isDemo } from '../../lib/mode'
import { MOD } from '../../lib/platform'
import type { DueFilter, Filters, Status, Task } from '../../lib/types'
import { Avatar } from '../ui/Avatar'
import { IconButton, Kbd } from '../ui/Button'
import { Logo } from '../ui/Logo'
import { ConfirmDialog } from '../ui/Overlay'

interface SidebarProps {
  tasks: Task[]
  filters: Filters
  onFiltersChange: (f: Filters) => void
  onOpenMenu: () => void
  onOpenShortcuts: () => void
  onClose?: () => void
}

export function Sidebar({ tasks, filters, onFiltersChange, onOpenMenu, onOpenShortcuts, onClose }: SidebarProps) {
  return (
    <div className="flex h-full flex-col bg-sidebar">
      <div className="flex h-16 shrink-0 items-center gap-2.5 px-4">
        <Logo size={32} />
        <span className="font-display text-[21px] font-extrabold tracking-[-0.03em]">Stride</span>
        {onClose && (
          <IconButton label="Close menu" className="ml-auto" onClick={onClose}>
            <X className="size-4" />
          </IconButton>
        )}
      </div>

      <div className="scrollbar-thin min-h-0 flex-1 space-y-5 overflow-y-auto px-3 pt-1 pb-4">
        <button
          type="button"
          onClick={onOpenMenu}
          className="flex h-9 w-full items-center gap-2 rounded-[10px] bg-surface-2 px-3 text-[13px] text-ink-3 transition-colors hover:text-ink"
        >
          <Search className="size-3.5" aria-hidden /> Jump to…
          <span className="ml-auto flex gap-0.5">
            <Kbd>{MOD}</Kbd>
            <Kbd>K</Kbd>
          </span>
        </button>
        <Progress tasks={tasks} filters={filters} onFiltersChange={onFiltersChange} />
        <TeamSection filters={filters} onFiltersChange={onFiltersChange} />
        <LabelSection filters={filters} onFiltersChange={onFiltersChange} />
      </div>

      <GuestFooter onOpenShortcuts={onOpenShortcuts} />
    </div>
  )
}

function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-1 flex h-7 items-center pr-1 pl-2">
      <h3 className="font-display text-[14px] font-bold text-ink">{children}</h3>
      <div className="ml-auto">{action}</div>
    </div>
  )
}

// ---------------------------------------------------------------- progress

/** How far along the board is: one track, split by status, filling from the left. */
function Progress({ tasks, filters, onFiltersChange }: Pick<SidebarProps, 'tasks' | 'filters' | 'onFiltersChange'>) {
  const total = tasks.length
  const count = (s: Status) => tasks.filter((t) => t.status === s).length
  const done = count('done')
  const pct = total ? Math.round((done / total) * 100) : 0
  const due = (d: DueFilter) => tasks.filter((t) => matchesDue(t, d)).length
  const track = [
    { status: 'done' as const, className: 'bg-volt' },
    { status: 'in_review' as const, className: 'bg-white/75' },
    { status: 'in_progress' as const, className: 'bg-white/45' },
    { status: 'todo' as const, className: 'bg-white/15' },
  ].filter((t) => count(t.status) > 0)

  return (
    <section aria-label="Progress" className="rounded-2xl bg-hero p-4 text-white">
      <div className="flex items-end justify-between">
        <p className="font-display text-[40px] leading-[0.85] font-extrabold tracking-[-0.04em] tabular">
          {pct}
          <span className="text-[22px]">%</span>
        </p>
        <p className="text-[12.5px] text-white/80 tabular">
          {done} of {total} done
        </p>
      </div>
      <div
        className="mt-3.5 flex h-2.5 -skew-x-[15deg] gap-[3px]"
        role="progressbar"
        aria-label="Tasks completed"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        {track.length === 0 && <span className="flex-1 rounded-[3px] bg-white/15" />}
        {track.map((t) => (
          <span
            key={t.status}
            title={`${STATUS_META[t.status].label}: ${count(t.status)}`}
            className={cn('rounded-[3px] transition-[flex-grow] duration-500', t.className)}
            style={{ flexGrow: count(t.status), flexBasis: 0 }}
          />
        ))}
      </div>
      <div className="mt-3.5 grid grid-cols-2 gap-2">
        {(['overdue', 'soon'] as const).map((d) => {
          const active = filters.due.includes(d)
          return (
            <button
              key={d}
              type="button"
              aria-pressed={active}
              title={active ? 'Showing only these. Click to clear.' : `Show only tasks that are ${DUE_META[d].label.toLowerCase()}`}
              onClick={() => onFiltersChange({ ...filters, due: toggleIn(filters.due, d) })}
              className={cn(
                'rounded-xl px-3 py-2 text-left transition-colors focus-visible:outline-white',
                active ? 'bg-volt text-[#14204f]' : 'bg-white/10 hover:bg-white/20',
              )}
            >
              <span className="block text-[18px] leading-tight font-semibold tabular">{due(d)}</span>
              <span className="block text-[12px] opacity-85">{DUE_META[d].label}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- team & labels

function TeamSection({ filters, onFiltersChange }: Pick<SidebarProps, 'filters' | 'onFiltersChange'>) {
  const { data: members = [], isPending } = useMembers()
  const create = useCreateMember()
  const remove = useDeleteMember()
  const [adding, setAdding] = useState(false)
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null)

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
                onRemove={() => setRemoving(m)}
                removeLabel={`Remove ${m.name}`}
                title={active ? `Showing ${m.name}'s tasks — click to clear` : `Show only ${m.name}'s tasks`}
              >
                <Avatar member={m} size={24} />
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
          defaultColor={SWATCHES[members.length % SWATCHES.length].value}
          onSubmit={(name, color) => create.mutate({ name, color })}
          onDone={() => setAdding(false)}
        />
      )}
      {removing && (
        <ConfirmDialog
          title={`Remove ${removing.name}?`}
          confirmLabel="Remove"
          onClose={() => setRemoving(null)}
          onConfirm={() => {
            onFiltersChange({ ...filters, memberIds: filters.memberIds.filter((x) => x !== removing.id) })
            remove.mutate(removing.id)
          }}
        >
          They’ll be unassigned from every task. The tasks stay on the board.
        </ConfirmDialog>
      )}
    </section>
  )
}

function LabelSection({ filters, onFiltersChange }: Pick<SidebarProps, 'filters' | 'onFiltersChange'>) {
  const { data: labels = [], isPending } = useLabels()
  const create = useCreateLabel()
  const remove = useDeleteLabel()
  const [adding, setAdding] = useState(false)
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null)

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
                onRemove={() => setRemoving(l)}
                removeLabel={`Delete label ${l.name}`}
                title={active ? `Filtering by ${l.name} — click to clear` : `Filter by ${l.name}`}
              >
                <span className="mx-[7px] size-2.5 rounded-[3px]" style={{ backgroundColor: l.color }} />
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
          defaultColor={SWATCHES[(labels.length + 4) % SWATCHES.length].value}
          onSubmit={(name, color) => create.mutate({ name, color })}
          onDone={() => setAdding(false)}
        />
      )}
      {removing && (
        <ConfirmDialog
          title={`Delete the “${removing.name}” label?`}
          confirmLabel="Delete"
          onClose={() => setRemoving(null)}
          onConfirm={() => {
            onFiltersChange({ ...filters, labelIds: filters.labelIds.filter((x) => x !== removing.id) })
            remove.mutate(removing.id)
          }}
        >
          It’ll be taken off every task that uses it. The tasks stay on the board.
        </ConfirmDialog>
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
          'flex h-9 w-full items-center gap-2.5 rounded-[10px] px-2 pr-9 text-left text-[13px] transition-colors',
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
        className="absolute top-1/2 right-1 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-lg text-ink-3 opacity-0 transition-opacity group-hover:opacity-100 pointer-coarse:opacity-100 hover:bg-surface-2 hover:text-danger focus:opacity-100"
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
    <form onSubmit={submit} className="mt-1.5 rounded-xl bg-surface p-2.5 shadow-card">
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
        className="h-8 w-full rounded-lg bg-surface-2 px-2.5 text-[13px] outline-none placeholder:text-ink-3"
      />
      <div className="mt-2.5 flex flex-wrap items-center gap-1" role="radiogroup" aria-label="Color">
        {SWATCHES.map(({ value: c, name }) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={c === color}
            aria-label={name}
            title={name}
            onClick={() => setColor(c)}
            className={cn('size-5 rounded-full transition-transform hover:scale-110', c === color && 'ring-2 ring-offset-1 ring-offset-surface')}
            style={{ backgroundColor: c, ['--tw-ring-color' as string]: c }}
          />
        ))}
      </div>
      <div className="mt-2 flex justify-end gap-1">
        <button type="button" onClick={onDone} className="h-7 rounded-md px-2.5 text-[12.5px] text-ink-2 hover:bg-surface-2">
          Cancel
        </button>
        <button type="submit" disabled={!name.trim()} className="h-7 rounded-md bg-accent px-2.5 text-[12.5px] font-medium text-white disabled:opacity-50">
          Add
        </button>
      </div>
    </form>
  )
}

// ---------------------------------------------------------------- footer

function GuestFooter({ onOpenShortcuts }: { onOpenShortcuts: () => void }) {
  const { startNewGuest } = useGuestSession()
  const { theme, toggle } = useTheme()
  const [resetting, setResetting] = useState(false)
  return (
    <div className="flex shrink-0 items-center gap-1 border-t border-line py-2.5 pr-2 pl-4">
      <div className="min-w-0 leading-tight">
        <p className="text-[13px] font-medium">{isDemo ? 'Demo board' : 'Guest board'}</p>
        <p className="text-[12px] text-ink-3">{isDemo ? 'Saved in this browser' : 'Private to you'}</p>
      </div>
      <div className="ml-auto flex">
        <IconButton label="Keyboard shortcuts" onClick={onOpenShortcuts}>
          <Keyboard className="size-4" />
        </IconButton>
        <IconButton label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} onClick={toggle}>
          {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </IconButton>
        <IconButton label="Start over with a fresh board" onClick={() => setResetting(true)}>
          <RotateCcw className="size-4" />
        </IconButton>
      </div>
      {resetting && (
        <ConfirmDialog
          title="Start over?"
          confirmLabel="Start over"
          onClose={() => setResetting(false)}
          onConfirm={() => void startNewGuest()}
        >
          You’ll get a fresh sample board. Everything on this one will be gone for good.
        </ConfirmDialog>
      )}
    </div>
  )
}
