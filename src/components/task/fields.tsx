import { Check, ChevronDown, Plus, Repeat as RepeatIcon, Timer, X } from 'lucide-react'
import { useId, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { PRIORITY_META, STATUS_META } from '../../lib/constants'
import { cn } from '../../lib/cn'
import { rankTaskMatches } from '../../lib/commandSearch'
import { inDays } from '../../lib/dates'
import { ESTIMATES, formatEstimate, parseEstimate } from '../../lib/duration'
import { toggleIn } from '../../lib/filters'
import { matchesWords, normalizeSearch } from '../../lib/taskSearch'
import { repeatLabel } from '../../lib/repeat'
import { PRIORITIES, REPEATS, STATUSES, type Label, type Priority, type Repeat, type Status, type Task, type TeamMember } from '../../lib/types'
import { Avatar } from '../ui/Avatar'
import { PriorityIcon, StatusIcon } from '../ui/Badges'
import { Popover } from '../ui/Popover'

export function FieldRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[96px_minmax(0,1fr)] items-start gap-3 py-1 max-[379px]:grid-cols-[72px_minmax(0,1fr)] max-[379px]:gap-2">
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
      aria-pressed={selected}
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

/** How long a task should take: one click, or typed. */
export function EstimatePicker({ value, onChange, spent, over }: {
  value: number | undefined
  onChange: (minutes: number | undefined) => void
  /** Time already spent rather than time needed. */
  spent?: boolean
  /** More than was needed. */
  over?: boolean
}) {
  const [text, setText] = useState('')
  const [wrong, setWrong] = useState(false)
  const label = value ? formatEstimate(value) : 'Not set'
  const display = spent ? (value ? `${label} spent` : 'Log time') : label
  return (
    <Popover
      className="w-44"
      trigger={({ open, toggle }) => (
        <button type="button" onClick={() => (setText(''), setWrong(false), toggle())} aria-expanded={open} aria-label={spent ? display : `Time needed: ${label}`} className={cn(pillTrigger, !value && 'text-ink-3', over && 'text-danger')}>
          {!spent && <Timer className="size-3.5 text-ink-3" />}
          {display}
          <ChevronDown className="size-3.5 text-ink-3" />
        </button>
      )}
    >
      {(close) => {
        const pick = (minutes: number | undefined) => (onChange(minutes), close())
        return (
          <>
            <input
              value={text}
              onChange={(e) => (setText(e.target.value), setWrong(false))}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return
                e.preventDefault()
                const minutes = parseEstimate(text)
                if (minutes) pick(minutes)
                else setWrong(true)
              }}
              placeholder="1h 30m"
              aria-label="Type a time, such as 1h 30m"
              aria-invalid={wrong}
              className={cn('mb-1 h-9 w-full rounded-lg bg-surface-2 px-2.5 text-[13.5px] outline-none placeholder:text-ink-3 focus:ring-2', wrong ? 'text-danger focus:ring-danger' : 'focus:ring-accent')}
            />
            <div className="grid grid-cols-3 gap-1">
              {ESTIMATES.map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={m === value}
                  onClick={() => pick(m)}
                  className={cn('h-9 rounded-lg text-[13px] font-medium tabular pointer-coarse:h-11', m === value ? 'bg-accent-soft text-accent-ink' : 'bg-surface-2 text-ink-2 hover:text-ink')}
                >
                  {formatEstimate(m)}
                </button>
              ))}
            </div>
            {value && <MenuItem onClick={() => pick(undefined)}>Clear</MenuItem>}
          </>
        )
      }}
    </Popover>
  )
}

/** Another task, by name. Click to open it. */
export function TaskChip({ task, onOpen, onRemove }: { task: Task; onOpen: (id: string) => void; onRemove?: () => void }) {
  return (
    <span className="inline-flex h-8 max-w-full items-center rounded-lg bg-surface-2 text-[13px] font-medium text-ink">
      <button type="button" onClick={() => onOpen(task.id)} className="inline-flex h-full min-w-0 items-center gap-1.5 rounded-lg px-2 hover:underline">
        <StatusIcon status={task.status} />
        <span className="truncate">{task.title}</span>
      </button>
      {onRemove && (
        <button type="button" onClick={onRemove} aria-label={`Stop waiting on ${task.title}`} className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-ink-3 hover:text-ink">
          <X className="size-3.5" />
        </button>
      )}
    </span>
  )
}

export function WaitPicker({ value, choices, onOpen, onChange }: { value: Task[]; choices: Task[]; onOpen: (id: string) => void; onChange: (ids: string[]) => void }) {
  const [query, setQuery] = useState('')
  const found = rankTaskMatches(choices, query)
  const ids = value.map((t) => t.id)
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
      {value.map((t) => (
        <TaskChip key={t.id} task={t} onOpen={onOpen} onRemove={() => onChange(ids.filter((id) => id !== t.id))} />
      ))}
      <Popover
        className="w-72 max-w-[calc(100vw-24px)]"
        trigger={({ open, toggle }) => (
          <button type="button" onClick={() => (setQuery(''), toggle())} aria-expanded={open} aria-label={value.length > 0 ? 'Wait on another task' : 'Waiting on: Nothing'} className={cn(pillTrigger, 'text-ink-3')}>
            {value.length > 0 ? <Plus className="size-3.5" /> : <>Nothing<ChevronDown className="size-3.5" /></>}
          </button>
        )}
      >
        {(close) => {
          const pick = (t: Task) => (onChange([...ids, t.id]), close())
          return (
            <>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter') return
                  e.preventDefault()
                  if (found[0]) pick(found[0])
                }}
                placeholder="Find a task"
                aria-label="Find a task"
                className="mb-1 h-9 w-full rounded-lg bg-surface-2 px-2.5 text-[13.5px] outline-none placeholder:text-ink-3 focus:ring-2 focus:ring-accent"
              />
              <div className="scrollbar-thin max-h-56 overflow-y-auto">
                {found.map((t) => (
                  <MenuItem key={t.id} onClick={() => pick(t)}>
                    <StatusIcon status={t.status} />
                    <span className="truncate">{t.title}</span>
                  </MenuItem>
                ))}
                {found.length === 0 && <p className="px-2 py-2 text-[13px] text-ink-3">No open tasks found.</p>}
              </div>
            </>
          )
        }}
      </Popover>
    </div>
  )
}

export function PriorityPicker({ value, onChange }: { value: Priority; onChange: (p: Priority) => void }) {
  return (
    <div role="radiogroup" aria-label="Priority" className="inline-flex max-w-full flex-wrap rounded-lg bg-surface-2 p-0.5">
      {PRIORITIES.map((p) => (
        <button
          key={p}
          type="button"
          role="radio"
          aria-checked={p === value}
          onClick={() => onChange(p)}
          className={cn(
            'inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium transition-all pointer-coarse:h-11',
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

const QUICK_DATES = [
  { label: 'Today', days: 0 },
  { label: 'Tomorrow', days: 1 },
  { label: 'In a week', days: 7 },
]

export function DateField({ value, onChange }: { value: string | null; onChange: (d: string | null) => void }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const quickRef = useRef<HTMLButtonElement>(null)
  // The button just pressed is about to disappear; keep focus in the form so shortcuts still work.
  const pick = (d: string | null) => {
    if (d !== value) onChange(d)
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
          'h-8 max-w-full min-w-0 rounded-lg bg-transparent px-2 text-[13.5px] font-medium outline-none hover:bg-surface-2 focus:bg-surface-2 tabular',
          value ? 'text-ink' : 'text-ink-3',
        )}
      />
      {value ? (
        <>
          <button
            type="button"
            onClick={() => pick(null)}
            aria-label="Clear due date"
            className="inline-flex size-7 items-center justify-center rounded-lg text-ink-3 hover:bg-surface-2 hover:text-ink"
          >
            <X className="size-3.5" />
          </button>
          <Popover
            align="end"
            className="w-48"
            trigger={({ open, toggle }) => (
              <button ref={quickRef} type="button" aria-expanded={open} onClick={toggle}
                className="inline-flex h-7 items-center gap-1 rounded-lg bg-surface-2 px-2.5 text-[12.5px] font-medium text-ink-2 hover:text-ink pointer-coarse:min-h-11">
                Quick dates <ChevronDown className="size-3.5" aria-hidden />
              </button>
            )}
          >
            {(close) => QUICK_DATES.map(({ label, days }) => {
              const due = inDays(days)
              return (
                <button key={label} type="button" aria-pressed={due === value}
                  onClick={() => {
                    if (due !== value) onChange(due)
                    close()
                    quickRef.current?.focus({ preventScroll: true })
                  }}
                  className="flex h-9 w-full items-center gap-2 rounded-lg px-2 text-left text-[13.5px] text-ink hover:bg-surface-2 pointer-coarse:min-h-11">
                  {label}
                  {due === value && <Check className="ml-auto size-3.5 text-accent" aria-hidden />}
                </button>
              )
            })}
          </Popover>
        </>
      ) : (
        QUICK_DATES.map(({ label, days }) => (
          <button
            key={label}
            type="button"
            onClick={() => pick(inDays(days))}
            className="h-7 rounded-lg bg-surface-2 px-2.5 text-[12.5px] font-medium text-ink-2 transition-colors hover:text-ink"
          >
            {label}
          </button>
        ))
      )}
    </div>
  )
}

const PICKER_PREVIEW = 8

/** Keep the common small-board picker as chips; larger ones don't fill the form. */
function ChipChoices<T extends { id: string; name: string }>({ items, value, noun, onChange, render }: {
  items: T[]; value: string[]; noun: 'people' | 'labels'; onChange: (ids: string[]) => void
  render: (item: T, onClick: (event: MouseEvent<HTMLButtonElement>) => void) => ReactNode
}) {
  const [query, setQuery] = useState('')
  const [expanded, setExpanded] = useState(false)
  const listId = useId()
  const searchRef = useRef<HTMLInputElement>(null)
  const searchable = items.length > PICKER_PREVIEW
  const words = searchable ? normalizeSearch(query).split(' ').filter(Boolean) : []
  const selected = new Set(value)
  const matches = (item: T) => matchesWords(words, normalizeSearch(item.name))
  const unselected = items.filter((item) => !selected.has(item.id))
  const selectedCount = items.length - unselected.length
  const preview = new Set(unselected.slice(0, Math.max(0, PICKER_PREVIEW - selectedCount)).map((item) => item.id))
  const hidden = unselected.length - preview.size
  // Always retain selected chips, even when a search excludes their names.
  const shown = items.filter((item) => !searchable || selected.has(item.id) ||
    (words.length ? matches(item) : expanded || preview.has(item.id)))
  const toggle = (item: T, event: MouseEvent<HTMLButtonElement>) => {
    const next = toggleIn(value, item.id)
    if (searchable && event.detail === 0 && selected.has(item.id)) {
      const nextUnselected = items.filter((choice) => !next.includes(choice.id))
      const nextCount = items.length - nextUnselected.length
      const hiddenAfter = words.length ? !matches(item) :
        !expanded && !nextUnselected.slice(0, Math.max(0, PICKER_PREVIEW - nextCount)).some((choice) => choice.id === item.id)
      // A keyboard user's selected chip may disappear when removed from a search.
      if (hiddenAfter) searchRef.current?.focus()
    }
    onChange(next)
  }

  return (
    <div className="min-w-0">
      {searchable && (
        <input
          ref={searchRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            // Finding a label or person is not submitting the enclosing task form.
            if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) e.preventDefault()
          }}
          aria-label={`Find ${noun}`}
          placeholder={`Find ${noun}`}
          className="mb-1.5 h-9 w-full min-w-0 rounded-lg bg-surface-2 px-2.5 text-[13px] outline-none placeholder:text-ink-3 focus:ring-2 focus:ring-accent"
        />
      )}
      <div id={listId} className="flex min-w-0 flex-wrap gap-1.5">
        {shown.map((item) => render(item, (event) => toggle(item, event)))}
        {searchable && !words.length && hidden > 0 && (
          <button
            type="button"
            aria-label={expanded ? `Show fewer ${noun}` : `Show ${hidden} more ${noun}`}
            aria-expanded={expanded}
            aria-controls={listId}
            onClick={() => setExpanded(!expanded)}
            className="h-8 rounded-lg px-2 text-[13px] font-medium text-ink-2 hover:bg-surface-2 hover:text-ink"
          >
            {expanded ? 'Show fewer' : `${hidden} more`}
          </button>
        )}
      </div>
      {words.length > 0 && !items.some(matches) && <p role="status" className="pt-1 text-[12.5px] text-ink-3">No matches</p>}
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
    <ChipChoices items={members} value={value} noun="people" onChange={onChange} render={(m, onClick) => {
        const on = value.includes(m.id)
        return (
          <button
            key={m.id}
            type="button"
            aria-pressed={on}
            title={m.name}
            onClick={onClick}
            className={cn(
              'inline-flex h-8 max-w-full min-w-0 items-center gap-1.5 rounded-full border pr-2.5 pl-1 text-[13px] font-medium transition-colors',
              on ? 'border-accent/40 bg-accent-soft text-accent-ink' : 'border-line text-ink-2 hover:border-line-strong hover:text-ink',
            )}
          >
            <Avatar member={m} size={24} />
            <span className="min-w-0 truncate">{m.name}</span>
          </button>
        )
      }} />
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
    <ChipChoices items={labels} value={value} noun="labels" onChange={onChange} render={(l, onClick) => {
        const on = value.includes(l.id)
        return (
          <button
            key={l.id}
            type="button"
            aria-pressed={on}
            title={l.name}
            onClick={onClick}
            className={cn(
              'inline-flex h-8 max-w-full min-w-0 items-center gap-1.5 rounded-full border px-2.5 text-[13px] font-medium transition-colors',
              on ? 'border-transparent text-ink' : 'border-line text-ink-2 hover:border-line-strong hover:text-ink',
            )}
            style={on ? { backgroundColor: `${l.color}22`, boxShadow: `inset 0 0 0 1px ${l.color}66` } : undefined}
          >
            <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: l.color }} />
            <span className="min-w-0 truncate">{l.name}</span>
          </button>
        )
      }} />
  )
}
