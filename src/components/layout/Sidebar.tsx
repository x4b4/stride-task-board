import { useQueryClient } from '@tanstack/react-query'
import { ChartColumn, ClipboardList, Download, Ellipsis, Keyboard, ListPlus, MonitorDown, Moon, PanelLeftClose, Pencil, Plus, Printer, RotateCcw, Rows3, TableRowsSplit, Search, Sun, Upload, Users, Workflow, X } from 'lucide-react'
import { useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { toast } from 'sonner'
import { boardSwapped, finishPendingDeletes, useCreateLabel, useCreateMember, useDeleteLabel, useDeleteMember, useLabels, useMembers, useUpdateLabel, useUpdateMember } from '../../hooks/queries'
import { useGuestSession } from '../../hooks/useGuestSession'
import { useTheme } from '../../hooks/useTheme'
import { DUE_META, STATUS_META, SWATCHES } from '../../lib/constants'
import { downloadBackup } from '../../lib/backup'
import { cn } from '../../lib/cn'
import { dropPatch, NOBODY, type DropSpot } from '../../lib/dropOn'
import { matchesDue, toggleIn } from '../../lib/filters'
import { isDemo } from '../../lib/mode'
import { countText, openCounts, type OpenCount } from '../../lib/openCounts'
import { useInstall } from '../../lib/install'
import { MOD } from '../../lib/platform'
import { useUnsaved } from '../../lib/saving'
import { BOARD_NAME_KEY, guardBoardPreferences, prefs } from '../../lib/storage'
import { readColumnLimits, writeColumnLimits } from '../../lib/columnLimits'
import { readFoldedColumns, writeFoldedColumns } from '../../lib/foldedColumns'
import { readSavedFilters, writeSavedFilters } from '../../lib/savedFilters'
import { UNASSIGNED, type DueFilter, type Filters, type Status, type Task } from '../../lib/types'
import type { Carried } from '../board/Board'
import { Avatar } from '../ui/Avatar'
import { IconButton, Kbd } from '../ui/Button'
import { Logo } from '../ui/Logo'
import { ConfirmDialog } from '../ui/Overlay'
import { MenuButton, MenuGroup, Popover } from '../ui/Popover'

interface SidebarProps {
  tasks: Task[]
  filters: Filters
  onFiltersChange: (f: Filters) => void
  /** A card being dragged, which can be dropped on a person or label. */
  carried: Carried | null
  onOpenMenu: () => void
  onAddList: () => void
  onStatusUpdate: () => void
  onStandup?: () => void
  onOpenFinished: () => void
  onOpenMap?: () => void
  onOpenShortcuts: () => void
  onExportTasks?: () => void
  onPrint?: () => void
  smallCards: boolean
  /** Left out when the board already has rows. */
  onAddRows?: () => void
  /** Left out when the board isn't on show. */
  onChangeCards?: () => void
  onClose?: () => void
  onHide?: () => void
}

export function Sidebar({ tasks, filters, onFiltersChange, carried, onOpenMenu, onAddList, onStatusUpdate, onStandup, onOpenFinished, onOpenMap, onOpenShortcuts, onExportTasks, onPrint, smallCards, onChangeCards, onAddRows, onClose, onHide }: SidebarProps) {
  const counts = useMemo(() => openCounts(tasks), [tasks])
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
        {onHide && (
          <IconButton label="Hide sidebar" className="ml-auto" data-sidebar-toggle onClick={onHide}>
            <PanelLeftClose className="size-4" />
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
        <Progress tasks={tasks} filters={filters} onFiltersChange={onFiltersChange} onOpenFinished={onOpenFinished} />
        <TeamSection carried={carried} counts={counts} filters={filters} onFiltersChange={onFiltersChange} />
        <LabelSection carried={carried} counts={counts} filters={filters} onFiltersChange={onFiltersChange} />
      </div>

      <GuestFooter onAddList={onAddList} onStatusUpdate={onStatusUpdate} onStandup={onStandup} onOpenMap={onOpenMap} onOpenShortcuts={onOpenShortcuts} onExportTasks={onExportTasks} onPrint={onPrint} smallCards={smallCards} onChangeCards={onChangeCards} onAddRows={onAddRows} />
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
function Progress({ tasks, filters, onFiltersChange, onOpenFinished }: Pick<SidebarProps, 'tasks' | 'filters' | 'onFiltersChange' | 'onOpenFinished'>) {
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
        <button
          type="button"
          title="Finished by week"
          onClick={onOpenFinished}
          className="-my-1.5 -mr-2 flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[12.5px] text-white/80 tabular transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-white"
        >
          {done} of {total} done <ChartColumn className="size-3.5" aria-hidden />
        </button>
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

type SectionProps = Pick<SidebarProps, 'filters' | 'onFiltersChange' | 'carried'> & { counts: Map<string, OpenCount> }
const NONE: OpenCount = { open: 0, overdue: 0 }

function TeamSection({ carried, counts, filters, onFiltersChange }: SectionProps) {
  const { data: members = [], isPending } = useMembers()
  const create = useCreateMember()
  const save = useUpdateMember()
  const remove = useDeleteMember()
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null)
  const nobody = filters.memberIds.includes(UNASSIGNED)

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
            if (editing === m.id) {
              return (
                <li key={m.id}>
                  <InlineForm
                    placeholder="Name"
                    maxLength={60}
                    initialName={m.name}
                    initialColor={m.color}
                    submitLabel="Save"
                    onSubmit={(name, color) => save.mutate({ id: m.id, name, color })}
                    onDone={() => setEditing(null)}
                  />
                </li>
              )
            }
            return (
              <SidebarRow
                key={m.id}
                spot={`person:${m.id}`}
                carried={carried}
                count={counts.get(m.id)}
                active={active}
                onClick={() => onFiltersChange({ ...filters, memberIds: toggleIn(filters.memberIds, m.id) })}
                onEdit={() => setEditing(m.id)}
                editLabel={`Edit ${m.name}`}
                onRemove={() => setRemoving(m)}
                removeLabel={`Remove ${m.name}`}
                title={active ? `Showing ${m.name}'s tasks — click to clear` : `Show only ${m.name}'s tasks`}
              >
                <Avatar member={m} size={24} />
                <span className="truncate">{m.name}</span>
              </SidebarRow>
            )
          })}
          {members.length > 0 && (nobody || counts.has(UNASSIGNED)) && (
            <SidebarRow
              spot={NOBODY}
              carried={carried}
              count={counts.get(UNASSIGNED)}
              active={nobody}
              onClick={() => onFiltersChange({ ...filters, memberIds: toggleIn(filters.memberIds, UNASSIGNED) })}
              title={nobody ? 'Showing tasks nobody has — click to clear' : 'Show only tasks nobody has'}
            >
              <span className="size-6 rounded-full border border-dashed border-ink-3" aria-hidden />
              <span className="truncate">Nobody</span>
            </SidebarRow>
          )}
          {members.length === 0 && !adding && <EmptyHint onClick={() => setAdding(true)}>Add your first teammate</EmptyHint>}
        </ul>
      )}
      {adding && (
        <InlineForm
          placeholder="Name"
          maxLength={60}
          initialColor={SWATCHES[members.length % SWATCHES.length].value}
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

function LabelSection({ carried, counts, filters, onFiltersChange }: SectionProps) {
  const { data: labels = [], isPending } = useLabels()
  const create = useCreateLabel()
  const save = useUpdateLabel()
  const remove = useDeleteLabel()
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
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
            if (editing === l.id) {
              return (
                <li key={l.id}>
                  <InlineForm
                    placeholder="Label name"
                    maxLength={30}
                    initialName={l.name}
                    initialColor={l.color}
                    submitLabel="Save"
                    onSubmit={(name, color) => save.mutate({ id: l.id, name, color })}
                    onDone={() => setEditing(null)}
                  />
                </li>
              )
            }
            return (
              <SidebarRow
                key={l.id}
                spot={`label:${l.id}`}
                carried={carried}
                count={counts.get(l.id)}
                active={active}
                onClick={() => onFiltersChange({ ...filters, labelIds: toggleIn(filters.labelIds, l.id) })}
                onEdit={() => setEditing(l.id)}
                editLabel={`Edit ${l.name}`}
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
        <InlineForm
          placeholder="Label name"
          maxLength={30}
          initialColor={SWATCHES[(labels.length + 4) % SWATCHES.length].value}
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

const rowAction = 'inline-flex size-7 items-center justify-center rounded-lg text-ink-3 hover:bg-surface-2'

/** A person or label that filters by itself. Its open tasks make way for the edit buttons, which only some rows have. */
function SidebarRow({
  spot,
  carried,
  active,
  count = NONE,
  onClick,
  onEdit,
  editLabel,
  onRemove,
  removeLabel,
  title,
  children,
}: {
  spot: DropSpot
  carried: Carried | null
  active: boolean
  count?: OpenCount
  onClick: () => void
  onEdit?: () => void
  editLabel?: string
  onRemove?: () => void
  removeLabel?: string
  title: string
  children: ReactNode
}) {
  const takes = !!dropPatch(carried?.task, spot)
  const over = carried?.over === spot
  return (
    <li className="group relative" data-drop={spot}>
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        title={`${title} (${countText(count)})`}
        className={cn(
          'flex h-9 w-full items-center gap-2.5 rounded-[10px] px-2 text-left text-[13px] transition-colors',
          onEdit ? 'pr-16 pointer-coarse:pr-24' : 'pr-9',
          active || over ? 'bg-accent-soft font-medium text-accent-ink' : 'text-ink-2 hover:bg-surface-2 hover:text-ink',
          takes && 'outline-1 -outline-offset-1 outline-dashed outline-line-strong',
          over && 'outline-2 outline-solid outline-accent',
        )}
      >
        {children}
      </button>
      {count.open > 0 && (
        <span
          aria-hidden
          className={cn(
            'pointer-events-none absolute inset-y-0 right-3 flex items-center text-[12.5px] tabular',
            count.overdue ? 'font-semibold text-danger' : 'text-ink-3',
            onEdit && 'transition-opacity pointer-coarse:right-[68px] pointer-fine:group-focus-within:opacity-0 pointer-fine:group-hover:opacity-0',
          )}
        >
          {count.open}
        </span>
      )}
      {onEdit && (
        <span className="absolute inset-y-0 right-1 flex items-center opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100">
          <button type="button" onClick={onEdit} aria-label={editLabel} title={editLabel} className={cn(rowAction, 'hover:text-ink')}>
            <Pencil className="size-3.5" />
          </button>
          <button type="button" onClick={onRemove} aria-label={removeLabel} title={removeLabel} className={cn(rowAction, 'hover:text-danger')}>
            <X className="size-3.5" />
          </button>
        </span>
      )}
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

function InlineForm({
  placeholder,
  maxLength,
  initialName = '',
  initialColor,
  submitLabel = 'Add',
  onSubmit,
  onDone,
}: {
  placeholder: string
  maxLength: number
  initialName?: string
  initialColor: string
  submitLabel?: string
  onSubmit: (name: string, color: string) => void
  onDone: () => void
}) {
  const [name, setName] = useState(initialName)
  const [color, setColor] = useState(initialColor)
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
          {submitLabel}
        </button>
      </div>
    </form>
  )
}

// ---------------------------------------------------------------- footer

function GuestFooter({ onAddList, onStatusUpdate, onStandup, onOpenMap, onOpenShortcuts, onExportTasks, onPrint, smallCards, onChangeCards, onAddRows }: Pick<SidebarProps, 'onAddList' | 'onStatusUpdate' | 'onStandup' | 'onOpenMap' | 'onOpenShortcuts' | 'onExportTasks' | 'onPrint' | 'smallCards' | 'onChangeCards' | 'onAddRows'>) {
  const { state, startNewGuest, reload } = useGuestSession()
  const { theme, toggle } = useTheme()
  const install = useInstall()
  const unsaved = useUnsaved()
  const qc = useQueryClient()
  const [resetting, setResetting] = useState(false)
  const [restoring, setRestoring] = useState<File | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const restore = async (file: File) => {
    try {
      const { prepareDemoImport, swapDemo } = await import('../../lib/demoApi')
      const apply = prepareDemoImport(await file.text())
      await finishPendingDeletes()
      const unchanged = guardBoardPreferences(state.status === 'ready' ? state.user.id : null)
      const putBack = await swapDemo(apply)
      boardSwapped('Backup restored', () => {
        const done = unchanged() && putBack()
        if (done) void qc.invalidateQueries()
        return done
      })
      await qc.invalidateQueries()
    } catch (e) {
      toast.error('Couldn’t restore that file', { description: e instanceof Error ? e.message : undefined, position: 'top-right' })
    }
  }

  const startOver = async () => {
    const id = state.status === 'ready' ? state.user.id : null
    const name = prefs.get(BOARD_NAME_KEY)
    const kept = id ? { filters: readSavedFilters(id), limits: readColumnLimits(id), folded: readFoldedColumns(id) } : null
    const setUp = (board: string | null, { filters, limits, folded }: NonNullable<typeof kept>) => {
      prefs.set(BOARD_NAME_KEY, board)
      if (!id) return
      writeSavedFilters(id, filters)
      writeColumnLimits(id, limits)
      writeFoldedColumns(id, folded)
    }
    if (!isDemo) {
      setUp(null, { filters: [], limits: {}, folded: [] })
      return startNewGuest()
    }
    try {
      await finishPendingDeletes()
      const { swapDemo } = await import('../../lib/demoApi')
      let unchanged = () => false
      const putBack = await swapDemo(async () => {
        if (!await startNewGuest(() => {
          setUp(null, { filters: [], limits: {}, folded: [] })
          unchanged = guardBoardPreferences(id)
        })) throw new Error('Couldn’t start a fresh board.')
      })
      boardSwapped('Fresh board ready', () => {
        const done = unchanged() && putBack()
        if (done) {
          if (kept) setUp(name, kept)
          else prefs.set(BOARD_NAME_KEY, name)
          reload()
        }
        return done
      })
    } catch (e) {
      toast.error('Couldn’t start over', { description: e instanceof Error ? e.message : undefined })
    }
  }

  return (
    <div className="flex shrink-0 items-center gap-1 border-t border-line py-2.5 pr-2 pl-4">
      <div className="min-w-0 leading-tight">
        <p className="text-[13px] font-medium">{isDemo ? 'Demo board' : 'Guest board'}</p>
        <p className="text-[12px] text-ink-3">{!isDemo ? 'Private to you' : unsaved ? 'Not being saved' : 'Saved in this browser'}</p>
      </div>
      <div className="ml-auto flex">
        <IconButton label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} onClick={toggle}>
          {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </IconButton>
        <Popover
          side="top"
          align="end"
          className="scrollbar-thin max-h-[calc(100dvh-4.5rem)] overflow-y-auto"
          trigger={({ open, toggle: toggleMenu }) => (
            <IconButton label="Board options" aria-expanded={open} onClick={toggleMenu}>
              <Ellipsis className="size-4" />
            </IconButton>
          )}
        >
          {(close) => (
            <>
              <MenuGroup>
                {onStandup && (
                  <MenuButton icon={<Users className="size-4" />} onClick={() => (close(), onStandup())}>
                    Stand-up
                  </MenuButton>
                )}
                {onOpenMap && (
                  <MenuButton icon={<Workflow className="size-4" />} onClick={() => (close(), onOpenMap())}>
                    Task map
                  </MenuButton>
                )}
                <MenuButton icon={<ClipboardList className="size-4" />} onClick={() => (close(), onStatusUpdate())}>
                  Write a status update
                </MenuButton>
              </MenuGroup>
              <MenuGroup>
                {onAddRows && (
                  <MenuButton icon={<TableRowsSplit className="size-4" />} onClick={() => (close(), onAddRows())}>
                    Board in rows
                  </MenuButton>
                )}
                {onChangeCards && (
                  <MenuButton icon={<Rows3 className="size-4" />} onClick={() => (close(), onChangeCards())}>
                    {smallCards ? 'Full cards' : 'Small cards'}
                  </MenuButton>
                )}
              </MenuGroup>
              <MenuGroup>
                <MenuButton icon={<ListPlus className="size-4" />} onClick={() => (close(), onAddList())}>
                  Add a list of tasks
                </MenuButton>
                {onPrint && (
                  <MenuButton icon={<Printer className="size-4" />} onClick={() => (close(), onPrint())}>
                    Print tasks
                  </MenuButton>
                )}
                {onExportTasks && (
                  <MenuButton icon={<Download className="size-4" />} onClick={() => (close(), onExportTasks())}>
                    Export tasks (CSV)
                  </MenuButton>
                )}
              </MenuGroup>
              <MenuGroup>
                {isDemo && (
                  <MenuButton icon={<Download className="size-4" />} onClick={() => (close(), void downloadBackup())}>
                    Save a backup
                  </MenuButton>
                )}
                {isDemo && (
                  <MenuButton icon={<Upload className="size-4" />} onClick={() => (close(), fileRef.current?.click())}>
                    Restore a backup
                  </MenuButton>
                )}
                <MenuButton icon={<RotateCcw className="size-4" />} onClick={() => (close(), setResetting(true))}>
                  Start over
                </MenuButton>
              </MenuGroup>
              <MenuGroup>
                {isDemo && install && (
                  <MenuButton icon={<MonitorDown className="size-4" />} onClick={() => (close(), install())}>
                    Install Stride
                  </MenuButton>
                )}
                <MenuButton icon={<Keyboard className="size-4" />} onClick={() => (close(), onOpenShortcuts())}>
                  Keyboard shortcuts
                </MenuButton>
              </MenuGroup>
            </>
          )}
        </Popover>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          aria-label="Backup file"
          onChange={(e) => {
            setRestoring(e.target.files?.[0] ?? null)
            e.target.value = '' // so choosing the same file again still fires
          }}
        />
      </div>
      {restoring && (
        <ConfirmDialog title="Replace this board?" confirmLabel="Replace" onClose={() => setRestoring(null)} onConfirm={() => void restore(restoring)}>
          Everything on this board will be replaced by the backup in “{restoring.name}”.
        </ConfirmDialog>
      )}
      {resetting && (
        <ConfirmDialog
          title="Start over?"
          confirmLabel="Start over"
          onClose={() => setResetting(false)}
          onConfirm={() => void startOver()}
        >
          You’ll get a fresh sample board. {isDemo ? 'You can undo this until you change something.' : 'Everything on this one will be gone for good.'}
        </ConfirmDialog>
      )}
    </div>
  )
}
