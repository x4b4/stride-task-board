import { Check, Clock, Hourglass, ListChecks, ListFilter, ListTodo, ListX, Menu, PanelLeftOpen, Plus, Search, Timer, X } from 'lucide-react'
import { forwardRef, useId, useImperativeHandle, useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import { AVAILABILITY_LABELS, CHECKLIST_LABELS, DUE_META, LOGGED_LABELS, PRIORITY_META, STATUS_META, TIME_LABELS } from '../../lib/constants'
import { cn } from '../../lib/cn'
import { activeFilterCount, toggleIn } from '../../lib/filters'
import { finishedFilter, suggestFilters, withFilter, type FilterOption } from '../../lib/searchFilters'
import { matchesWords, normalizeSearch } from '../../lib/taskSearch'
import { BOARD_NAME_KEY, DEFAULT_BOARD_NAME, prefs } from '../../lib/storage'
import { VIEW_META, VIEWS, type View } from '../../lib/views'
import { AVAILABILITY_FILTERS, CHECKLIST_FILTERS, DUE_FILTERS, EMPTY_FILTERS, LOGGED_FILTERS, PRIORITIES, STATUSES, TIME_FILTERS, UNASSIGNED, UNLABELLED, type AvailabilityFilter, type ChecklistFilter, type DueFilter, type Filters, type Label, type LoggedFilter, type Priority, type Status, type TeamMember, type TimeFilter } from '../../lib/types'
import { Avatar } from '../ui/Avatar'
import { PriorityIcon } from '../ui/Badges'
import { Button, IconButton, Kbd } from '../ui/Button'
import { Popover } from '../ui/Popover'
import { SavedFilters } from './SavedFilters'

export interface SearchHandle { focus: () => void }

interface ToolbarProps {
  workspaceId: string
  filters: Filters
  onFiltersChange: (f: Filters) => void
  members: TeamMember[]
  labels: Label[]
  view: View
  onViewChange: (v: View) => void
  /** One line under the title saying where things stand. */
  summary: string
  /** Only when something shown is overdue. */
  onCatchUp?: () => void
  /** Only when there's an open task. */
  onWhatNow?: () => void
  onCreate: () => void
  onOpenMenu: () => void
  /** Only when the sidebar is hidden. */
  onShowSidebar?: () => void
}

export const Toolbar = forwardRef<SearchHandle, ToolbarProps>(function Toolbar(
  { workspaceId, filters, onFiltersChange, members, labels, view, onViewChange, summary, onCatchUp, onWhatNow, onCreate, onOpenMenu, onShowSidebar },
  searchRef,
) {
  const desktopSearch = useRef<HTMLInputElement>(null)
  const phoneSearch = useRef<HTMLInputElement>(null)
  useImperativeHandle(searchRef, () => ({
    focus: () => {
      const visible = desktopSearch.current?.getClientRects().length ? desktopSearch.current : phoneSearch.current
      visible?.focus()
    },
  }), [])
  const count = activeFilterCount(filters)
  const toggle = <K extends 'statuses' | 'availability' | 'checklist' | 'time' | 'logged' | 'due' | 'priorities' | 'labelIds' | 'memberIds'>(key: K, id: Filters[K][number]) =>
    onFiltersChange({ ...filters, [key]: toggleIn(filters[key] as string[], id) })

  return (
    <div className="@container relative z-30 shrink-0 px-4 pt-3 pb-3 sm:px-6 sm:pt-5 sm:pb-4">
      <div className="flex items-center gap-2 @max-4xl:flex-wrap">
        <IconButton label="Open menu" className="lg:hidden" onClick={onOpenMenu}>
          <Menu className="size-4" />
        </IconButton>
        {onShowSidebar && (
          <IconButton label="Show sidebar" className="-ml-2 max-lg:hidden" data-sidebar-toggle onClick={onShowSidebar}>
            <PanelLeftOpen className="size-4" />
          </IconButton>
        )}
        {/* Without room for one row, the summary, then search and views, get their own. */}
        <div className="min-w-0 @max-4xl:contents">
          <BoardName />
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-2 text-[13px] @max-4xl:order-last @max-4xl:basis-full @4xl:flex-nowrap">
            <p className="truncate text-ink-3" aria-live="polite">{summary}</p>
            {onCatchUp && (
              <button type="button" onClick={onCatchUp} title="Go through overdue tasks one at a time" className="relative shrink-0 rounded-md px-1 font-medium text-accent-ink after:absolute after:-inset-y-1 after:inset-x-0 hover:underline sm:after:-inset-y-2">
                Catch up
              </button>
            )}
            {onWhatNow && (
              <button type="button" onClick={onWhatNow} title="Pick tasks that fit the time you have" className="relative shrink-0 rounded-md px-1 font-medium text-accent-ink after:absolute after:-inset-y-1 after:inset-x-0 hover:underline sm:after:-inset-y-2">
                What now?
              </button>
            )}
          </div>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <SearchField ref={desktopSearch} filters={filters} onFiltersChange={onFiltersChange} members={members} labels={labels} />

          <div className="hidden @4xl:block">
            <ViewSwitch view={view} onChange={onViewChange} />
          </div>

          <Popover
            align="end"
            className="scrollbar-thin max-h-[70vh] w-64 overflow-y-auto"
            trigger={({ toggle: open }) => (
              <Button onClick={open} className={cn(count > 0 && 'text-accent-ink ring-1 ring-accent/40')}>
                <ListFilter className="size-3.5" />
                <span className="sr-only sm:not-sr-only">Filter</span>
                {count > 0 && (
                  <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10.5px] font-semibold text-white tabular">
                    {count}
                    <span className="sr-only"> active</span>
                  </span>
                )}
              </Button>
            )}
          >
            <FilterGroup title="Status">
              {STATUSES.map((s) => (
                <CheckRow key={s} checked={filters.statuses.includes(s)} onChange={() => toggle('statuses', s)}>
                  <Dot color={STATUS_META[s].color} /> {STATUS_META[s].label}
                </CheckRow>
              ))}
            </FilterGroup>
            <FilterGroup title="Availability">
              {AVAILABILITY_FILTERS.map((a) => (
                <CheckRow key={a} checked={filters.availability.includes(a)} onChange={() => toggle('availability', a)}>
                  <AvailabilityIcon value={a} /> {AVAILABILITY_LABELS[a]}
                </CheckRow>
              ))}
            </FilterGroup>
            <FilterGroup title="Checklist">
              {CHECKLIST_FILTERS.map((value) => (
                <CheckRow key={value} checked={filters.checklist.includes(value)} onChange={() => toggle('checklist', value)}>
                  <ChecklistFilterIcon value={value} /> {CHECKLIST_LABELS[value]}
                </CheckRow>
              ))}
            </FilterGroup>
            <FilterGroup title="Time needed">
              {TIME_FILTERS.map((value) => (
                <CheckRow key={value} checked={filters.time.includes(value)} onChange={() => toggle('time', value)}>
                  <TimeFilterIcon value={value} /> {TIME_LABELS[value]}
                </CheckRow>
              ))}
            </FilterGroup>
            <FilterGroup title="Logged time">
              {LOGGED_FILTERS.map((value) => (
                <CheckRow key={value} checked={filters.logged.includes(value)} onChange={() => toggle('logged', value)}>
                  <LoggedFilterIcon value={value} /> {LOGGED_LABELS[value]}
                </CheckRow>
              ))}
            </FilterGroup>
            <FilterGroup title="Due">
              {DUE_FILTERS.map((d) => (
                <CheckRow key={d} checked={filters.due.includes(d)} onChange={() => toggle('due', d)}>
                  <Dot color={DUE_META[d].color} /> {DUE_META[d].label}
                </CheckRow>
              ))}
            </FilterGroup>
            <FilterGroup title="Priority">
              {PRIORITIES.map((p) => (
                <CheckRow key={p} checked={filters.priorities.includes(p)} onChange={() => toggle('priorities', p)}>
                  <PriorityIcon priority={p} /> {PRIORITY_META[p].label}
                </CheckRow>
              ))}
            </FilterGroup>
            <CompactFilterGroup title="Label" noun="labels" items={labels} selected={filters.labelIds} onToggle={(id) => toggle('labelIds', id)} renderIcon={(l) => <Dot color={l.color} />}>
              <CheckRow checked={filters.labelIds.includes(UNLABELLED)} onChange={() => toggle('labelIds', UNLABELLED)}>
                <span className="mx-[3px] size-2.5 shrink-0 rounded-[3px] border border-dashed border-ink-3" aria-hidden /> No label
              </CheckRow>
            </CompactFilterGroup>
            <CompactFilterGroup title="Assignee" noun="people" items={members} selected={filters.memberIds} onToggle={(id) => toggle('memberIds', id)} renderIcon={(m) => <Avatar member={m} size={16} />}>
              <CheckRow checked={filters.memberIds.includes(UNASSIGNED)} onChange={() => toggle('memberIds', UNASSIGNED)}>
                <span className="size-4 shrink-0 rounded-full border border-dashed border-ink-3" aria-hidden /> Nobody
              </CheckRow>
            </CompactFilterGroup>
            <SavedFilters workspaceId={workspaceId} filters={filters} onFiltersChange={onFiltersChange} members={members} labels={labels} />
            {count > 0 && (
              <button
                type="button"
                onClick={() => onFiltersChange({ ...EMPTY_FILTERS, search: filters.search })}
                className="mt-1 h-8 w-full rounded-md border-t border-line text-[12.5px] font-medium text-ink-2 hover:bg-surface-2"
              >
                Clear filters
              </button>
            )}
          </Popover>

          <Button variant="primary" onClick={onCreate}>
            <Plus className="size-4" />
            <span className="sr-only sm:not-sr-only">New task</span>
            <span className="hidden md:inline-flex" aria-hidden>
              <Kbd>C</Kbd>
            </span>
          </Button>
        </div>
      </div>

      <div className="mt-3 flex gap-2 @4xl:hidden">
        <SearchField ref={phoneSearch} phone filters={filters} onFiltersChange={onFiltersChange} members={members} labels={labels} />
        <ViewSwitch view={view} onChange={onViewChange} />
      </div>

      <ActiveFilterChips filters={filters} onFiltersChange={onFiltersChange} members={members} labels={labels} />
    </div>
  )
})

type FilterProps = Pick<ToolbarProps, 'filters' | 'onFiltersChange' | 'members' | 'labels'>

/** Searches as you type, and offers the filters that match the last word. */
const SearchField = forwardRef<HTMLInputElement, FilterProps & { phone?: boolean }>(
  function SearchField({ filters, onFiltersChange, members, labels, phone }, ref) {
    const input = useRef<HTMLInputElement>(null)
    const listId = useId()
    useImperativeHandle(ref, () => input.current!)
    // What's in the box while it ends in “@mi”, which isn't searched for.
    const [draft, setDraft] = useState<{ text: string; search: string } | null>(null)
    const value = draft?.search === filters.search ? draft.text : filters.search
    const [open, setOpen] = useState(false)
    const [picked, setPicked] = useState<number | null>(null)
    const { options, rest, marked } = suggestFilters(value, { members, labels })
    const showing = open && options.length > 0
    // Enter only takes a filter you've pointed at, or asked for with @, # or !.
    const active = showing ? (picked ?? (marked ? 0 : -1)) : -1

    const add = (option: FilterOption, words: string) => {
      setPicked(null)
      // Keeps the space after the words left, ready for the next one.
      setDraft({ text: words, search: words.trim() })
      onFiltersChange(withFilter(filters, option, words))
    }
    const change = (text: string) => {
      setPicked(null)
      setOpen(true)
      const finished = finishedFilter(text, { members, labels })
      if (finished) return add(finished, finished.rest)
      const next = suggestFilters(text, { members, labels })
      const search = next.marked ? next.rest : text
      setDraft({ text, search })
      onFiltersChange({ ...filters, search })
    }
    return (
      <div className={cn('relative', phone ? 'min-w-0 flex-1' : 'hidden @4xl:block')}>
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-ink-3" />
        <input
          ref={input}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showing}
          aria-controls={showing ? listId : undefined}
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          autoComplete="off"
          value={value}
          onChange={(e) => change(e.target.value)}
          onBlur={() => setOpen(false)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              change('')
              e.currentTarget.blur()
            }
            if (!showing || e.nativeEvent.isComposing) return
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              setPicked(e.key === 'ArrowDown' ? (active + 1) % options.length : active <= 0 ? options.length - 1 : active - 1)
            }
            if (e.key === 'Enter' && active >= 0) {
              e.preventDefault()
              add(options[active], rest)
            }
          }}
          placeholder="Search tasks"
          aria-label="Search tasks"
          className={cn(
            'rounded-[10px] bg-surface pr-9 pl-8 shadow-card outline-none placeholder:text-ink-3 focus:ring-2 focus:ring-accent',
            phone ? 'h-10 w-full text-[14px]' : 'h-9 w-44 xl:w-60 text-[13px]',
          )}
        />
        {value ? (
          <button
            type="button"
            aria-label="Clear search"
            title="Clear search"
            onClick={() => {
              change('')
              input.current?.focus()
            }}
            className="absolute top-1/2 right-1 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-ink-3 hover:bg-surface-2 hover:text-ink"
          >
            <X className="size-4" aria-hidden />
          </button>
        ) : !phone && (
          <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-ink-3" aria-hidden>
            <Kbd>/</Kbd>
          </span>
        )}
        {showing && (
          <ul
            id={listId}
            role="listbox"
            aria-label="Filters"
            className="animate-pop-in scrollbar-thin absolute top-full left-0 z-30 mt-1.5 max-h-72 w-full min-w-60 overflow-y-auto rounded-xl bg-surface p-1.5 shadow-overlay"
            // Keep the cursor in the box, so typing carries on.
            onMouseDown={(e) => e.preventDefault()}
          >
            {options.map((o, i) => (
              <li
                key={`${o.facet}-${o.id}`}
                ref={i === active ? (el) => el?.scrollIntoView({ block: 'nearest' }) : undefined}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                onClick={() => add(o, rest)}
                className={cn('flex cursor-pointer items-center gap-2 rounded-lg px-2 text-[13px] hover:bg-surface-2', (o.facet === 'time' || o.facet === 'logged')
                  ? 'min-h-8 py-1 pointer-coarse:min-h-11' : 'h-8 pointer-coarse:h-11', i === active && 'bg-surface-2')}
              >
                <FilterIcon option={o} members={members} labels={labels} />
                <span className={(o.facet === 'time' || o.facet === 'logged') ? 'min-w-0 leading-tight' : 'truncate'}>{o.name}</span>
                <span className="ml-auto shrink-0 text-[12px] text-ink-3">{o.group}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    )
  },
)

function FilterIcon({ option: { facet, id }, members, labels }: { option: FilterOption } & Pick<FilterProps, 'members' | 'labels'>) {
  if (facet === 'priorities') return <PriorityIcon priority={id as Priority} />
  if (facet === 'availability') return <AvailabilityIcon value={id as AvailabilityFilter} />
  if (facet === 'checklist') return <ChecklistFilterIcon value={id as ChecklistFilter} />
  if (facet === 'time') return <TimeFilterIcon value={id as TimeFilter} />
  if (facet === 'logged') return <LoggedFilterIcon value={id as LoggedFilter} />
  if (facet === 'due') return <Dot color={DUE_META[id as DueFilter].color} />
  if (facet === 'statuses') return <Dot color={STATUS_META[id as Status].color} />
  if (facet === 'memberIds') {
    const member = members.find((m) => m.id === id)
    return member ? <Avatar member={member} size={16} /> : <span className="size-4 shrink-0 rounded-full border border-dashed border-ink-3" aria-hidden />
  }
  const label = labels.find((l) => l.id === id)
  return label ? <Dot color={label.color} /> : <span className="mx-[3px] size-2.5 shrink-0 rounded-[3px] border border-dashed border-ink-3" aria-hidden />
}

const nameStyle = 'font-display text-[22px] leading-tight font-extrabold tracking-[-0.025em] sm:text-[26px]'

/** The title; click to rename. Kept in this browser, like the view and theme. */
function BoardName() {
  const [name, setName] = useState(() => prefs.get(BOARD_NAME_KEY) ?? DEFAULT_BOARD_NAME)
  const [editing, setEditing] = useState(false)
  const save = (value: string) => {
    const next = value.trim() || DEFAULT_BOARD_NAME
    setName(next)
    prefs.set(BOARD_NAME_KEY, next)
    setEditing(false)
  }
  if (editing) {
    return (
      <input
        autoFocus
        defaultValue={name}
        maxLength={60}
        aria-label="Board name"
        onFocus={(e) => e.target.select()}
        onBlur={(e) => save(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
          if (e.key === 'Escape') setEditing(false)
        }}
        className={cn(nameStyle, '-mx-1.5 w-full max-w-72 @max-4xl:min-w-0 @max-4xl:flex-1 rounded-lg bg-surface px-1.5 outline-2 outline-accent')}
      />
    )
  }
  return (
    <h1 className={cn(nameStyle, '@max-4xl:min-w-0 @max-4xl:flex-1')}>
      <button type="button" title="Rename board" onClick={() => setEditing(true)} className="-mx-1.5 block max-w-[calc(100%+0.75rem)] truncate rounded-lg px-1.5 text-left hover:bg-column">
        {name}
      </button>
    </h1>
  )
}

const AVAILABILITY_ICONS = { ready: Check, waiting: Hourglass, stuck: Clock }
function AvailabilityIcon({ value }: { value: AvailabilityFilter }) {
  const Icon = AVAILABILITY_ICONS[value]
  return <Icon className="mx-px size-3.5 shrink-0 text-ink-3" aria-hidden />
}

const CHECKLIST_ICONS = { open: ListTodo, complete: ListChecks, none: ListX }

function TimeFilterIcon({ value }: { value: TimeFilter }) {
  return <Timer className={cn('mx-px size-3.5 shrink-0 text-ink-3', value === 'none' && 'opacity-40')} aria-hidden />
}

function LoggedFilterIcon({ value }: { value: LoggedFilter }) {
  return <Clock className={cn('mx-px size-3.5 shrink-0 text-ink-3', value === 'unlogged' && 'opacity-40')} aria-hidden />
}

function ChecklistFilterIcon({ value }: { value: ChecklistFilter }) {
  const Icon = CHECKLIST_ICONS[value]
  return <Icon className="mx-px size-3.5 shrink-0 text-ink-3" aria-hidden />
}

function Dot({ color }: { color: string }) {
  return <span className="mx-[3px] size-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: color }} aria-hidden />
}

function ViewSwitch({ view, onChange }: { view: View; onChange: (v: View) => void }) {
  const options = VIEWS.map((id) => ({ id, ...VIEW_META[id] }))
  return (
    <div role="group" aria-label="View" className="inline-flex shrink-0 rounded-[10px] bg-column p-0.5">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-label={o.label}
          title={o.label}
          aria-pressed={view === o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            'inline-flex h-9 w-10 items-center justify-center rounded-lg transition-colors @4xl:h-8 @4xl:w-9',
            view === o.id ? 'bg-surface text-ink shadow-card' : 'text-ink-3 hover:text-ink',
          )}
        >
          <o.icon className="size-4" />
        </button>
      ))}
    </div>
  )
}

function FilterGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={title} className="py-1">
      <p className="px-2 pt-1 pb-1 text-[12.5px] font-semibold text-ink-3">{title}</p>
      {children}
    </div>
  )
}

/** Long boards get a search and a short preview, without hiding checked filters. */
function CompactFilterGroup<T extends { id: string; name: string }>({ title, noun, items, selected, onToggle, renderIcon, children }: {
  title: string
  noun: string
  items: T[]
  selected: string[]
  onToggle: (id: string) => void
  renderIcon: (item: T) => ReactNode
  children: ReactNode
}) {
  const [query, setQuery] = useState('')
  const [expanded, setExpanded] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)
  const listId = useId()
  const compact = items.length > 8
  const words = compact ? normalizeSearch(query).split(' ').filter(Boolean) : []
  const matches = (item: T) => matchesWords(words, normalizeSearch(item.name))
  const preview = (ids: string[]) => {
    const unselected = items.filter((item) => !ids.includes(item.id))
    return unselected.slice(0, Math.max(0, 6 - (items.length - unselected.length)))
  }
  const visible = (item: T, ids: string[], shortList: T[]) =>
    !compact || ids.includes(item.id) || (words.length ? matches(item) : expanded || shortList.includes(item))
  const shortList = preview(selected)
  const hidden = items.filter((item) => !selected.includes(item.id) && !shortList.includes(item)).length
  return (
    <FilterGroup title={title}>
      {compact && (
        <div className="px-2 pb-1">
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={`Find ${noun} to filter`}
            placeholder={`Find ${noun}`}
            className="h-9 w-full min-w-0 rounded-lg bg-surface-2 px-2.5 text-[13px] outline-none placeholder:text-ink-3 focus:ring-2 focus:ring-accent"
          />
        </div>
      )}
      {children}
      <div id={listId}>
        {items.filter((item) => visible(item, selected, shortList)).map((item) => (
          <CheckRow key={item.id} checked={selected.includes(item.id)} onChange={(event) => {
            // If a keyboard user's unchecked choice is hidden, put focus back in search.
            const next = toggleIn(selected, item.id)
            if (event.currentTarget.matches(':focus-visible') && !visible(item, next, preview(next))) searchRef.current?.focus()
            onToggle(item.id)
          }}>
            <span aria-hidden className="inline-flex shrink-0">{renderIcon(item)}</span>
            <span className="min-w-0 break-words">{item.name}</span>
          </CheckRow>
        ))}
      </div>
      {words.length > 0 && !items.some(matches) && <p role="status" className="px-2 py-1 text-[12.5px] text-ink-3">No matches</p>}
      {compact && !words.length && hidden > 0 && (
        <button
          type="button"
          aria-label={expanded ? `Show fewer ${noun}` : `Show ${hidden} more ${noun}`}
          aria-expanded={expanded}
          aria-controls={listId}
          onClick={() => setExpanded(!expanded)}
          className="h-8 w-full rounded-lg px-2 text-left text-[13px] font-medium text-ink-2 hover:bg-surface-2 hover:text-ink"
        >
          {expanded ? 'Show fewer' : `${hidden} more`}
        </button>
      )}
    </FilterGroup>
  )
}

function CheckRow({ checked, onChange, children }: { checked: boolean; onChange: (event: ChangeEvent<HTMLInputElement>) => void; children: ReactNode }) {
  return (
    <label className="flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-[13.5px] hover:bg-surface-2">
      <input type="checkbox" checked={checked} onChange={onChange} className="size-4 shrink-0 accent-[var(--accent)]" />
      {children}
    </label>
  )
}

function ActiveFilterChips({ filters, onFiltersChange, members, labels }: FilterProps) {
  const chips: { key: string; name: string; label: ReactNode; remove: () => void }[] = [
    ...filters.statuses.map((s) => ({
      key: `s-${s}`,
      name: STATUS_META[s].label,
      label: (
        <>
          <Dot color={STATUS_META[s].color} /> {STATUS_META[s].label}
        </>
      ),
      remove: () => onFiltersChange({ ...filters, statuses: filters.statuses.filter((x) => x !== s) }),
    })),
    ...filters.availability.map((a) => ({
      key: `a-${a}`,
      name: AVAILABILITY_LABELS[a],
      label: <><AvailabilityIcon value={a} /> {AVAILABILITY_LABELS[a]}</>,
      remove: () => onFiltersChange({ ...filters, availability: filters.availability.filter((x) => x !== a) }),
    })),
    ...filters.checklist.map((value) => ({
      key: `c-${value}`,
      name: CHECKLIST_LABELS[value],
      label: <><ChecklistFilterIcon value={value} /> {CHECKLIST_LABELS[value]}</>,
      remove: () => onFiltersChange({ ...filters, checklist: filters.checklist.filter((x) => x !== value) }),
    })),
    ...filters.time.map((value) => ({
      key: `t-${value}`,
      name: TIME_LABELS[value],
      label: <><TimeFilterIcon value={value} /> {TIME_LABELS[value]}</>,
      remove: () => onFiltersChange({ ...filters, time: filters.time.filter((x) => x !== value) }),
    })),
    ...filters.logged.map((value) => ({
      key: `logged-${value}`,
      name: LOGGED_LABELS[value],
      label: <><LoggedFilterIcon value={value} /> {LOGGED_LABELS[value]}</>,
      remove: () => onFiltersChange({ ...filters, logged: filters.logged.filter((x) => x !== value) }),
    })),
    ...filters.due.map((d) => ({
      key: `d-${d}`,
      name: DUE_META[d].label,
      label: (
        <>
          <Dot color={DUE_META[d].color} /> {DUE_META[d].label}
        </>
      ),
      remove: () => onFiltersChange({ ...filters, due: filters.due.filter((x) => x !== d) }),
    })),
    ...(filters.memberIds.includes(UNASSIGNED)
      ? [{
          key: 'unassigned',
          name: 'Nobody assigned',
          label: 'Nobody assigned' as ReactNode,
          remove: () => onFiltersChange({ ...filters, memberIds: filters.memberIds.filter((x) => x !== UNASSIGNED) }),
        }]
      : []),
    ...filters.priorities.map((p) => ({
      key: `p-${p}`,
      name: PRIORITY_META[p].label,
      label: (
        <>
          <PriorityIcon priority={p} /> {PRIORITY_META[p].label}
        </>
      ),
      remove: () => onFiltersChange({ ...filters, priorities: filters.priorities.filter((x) => x !== p) }),
    })),
    ...(filters.labelIds.includes(UNLABELLED)
      ? [{
          key: 'unlabelled',
          name: 'No label',
          label: 'No label' as ReactNode,
          remove: () => onFiltersChange({ ...filters, labelIds: filters.labelIds.filter((x) => x !== UNLABELLED) }),
        }]
      : []),
    ...filters.labelIds.flatMap((id) => {
      const l = labels.find((x) => x.id === id)
      return l
        ? [{
            key: `l-${id}`,
            name: l.name,
            label: (
              <>
                <Dot color={l.color} /> {l.name}
              </>
            ),
            remove: () => onFiltersChange({ ...filters, labelIds: filters.labelIds.filter((x) => x !== id) }),
          }]
        : []
    }),
    ...filters.memberIds.flatMap((id) => {
      const m = members.find((x) => x.id === id)
      return m
        ? [{
            key: `m-${id}`,
            name: m.name,
            label: (
              <>
                <Avatar member={m} size={14} /> {m.name}
              </>
            ),
            remove: () => onFiltersChange({ ...filters, memberIds: filters.memberIds.filter((x) => x !== id) }),
          }]
        : []
    }),
  ]
  if (chips.length === 0) return null
  return (
    <div className="mt-3 flex flex-wrap items-center gap-1.5">
      {chips.map((c) => (
        <span key={c.key} className="inline-flex h-7 items-center gap-1.5 rounded-lg bg-surface pr-1 pl-2.5 text-[12.5px] font-medium shadow-card">
          {c.label}
          <button type="button" onClick={c.remove} aria-label={`Remove filter: ${c.name}`} className="inline-flex size-5 items-center justify-center rounded-full text-ink-3 hover:bg-surface-2 hover:text-ink">
            <X className="size-3" />
          </button>
        </span>
      ))}
      <button
        type="button"
        onClick={() => onFiltersChange({ ...EMPTY_FILTERS, search: filters.search })}
        className="h-7 px-1.5 text-[12.5px] font-medium text-ink-3 hover:text-ink"
      >
        Clear all
      </button>
    </div>
  )
}
