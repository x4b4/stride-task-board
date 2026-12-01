import { ListFilter, Menu, Plus, Search, X } from 'lucide-react'
import { forwardRef, type ReactNode } from 'react'
import { PRIORITY_META } from '../../lib/constants'
import { cn } from '../../lib/cn'
import { activeFilterCount } from '../../lib/filters'
import { EMPTY_FILTERS, PRIORITIES, type Filters, type Label, type TeamMember } from '../../lib/types'
import { Avatar } from '../ui/Avatar'
import { PriorityIcon } from '../ui/Badges'
import { Button, IconButton, Kbd } from '../ui/Button'
import { Popover } from '../ui/Popover'

interface ToolbarProps {
  filters: Filters
  onFiltersChange: (f: Filters) => void
  members: TeamMember[]
  labels: Label[]
  onCreate: () => void
  onOpenMenu: () => void
}

export const Toolbar = forwardRef<HTMLInputElement, ToolbarProps>(function Toolbar(
  { filters, onFiltersChange, members, labels, onCreate, onOpenMenu },
  searchRef,
) {
  const count = activeFilterCount(filters)
  const toggle = <K extends 'priorities' | 'labelIds' | 'memberIds'>(key: K, id: Filters[K][number]) => {
    const list = filters[key] as string[]
    onFiltersChange({ ...filters, [key]: list.includes(id) ? list.filter((x) => x !== id) : [...list, id] })
  }

  return (
    <div className="shrink-0 px-4 pt-3 pb-3 sm:px-6 sm:pt-4">
      <div className="flex items-center gap-2">
        <IconButton label="Open menu" className="lg:hidden" onClick={onOpenMenu}>
          <Menu className="size-4" />
        </IconButton>
        <div className="min-w-0">
          <h1 className="truncate text-[17px] font-semibold tracking-[-0.015em]">Product Board</h1>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <label className="relative hidden sm:block">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-ink-3" />
            <input
              ref={searchRef}
              value={filters.search}
              onChange={(e) => onFiltersChange({ ...filters, search: e.target.value })}
              onKeyDown={(e) => e.key === 'Escape' && (onFiltersChange({ ...filters, search: '' }), e.currentTarget.blur())}
              placeholder="Search tasks"
              aria-label="Search tasks"
              className="h-8 w-56 rounded-lg bg-surface pr-8 pl-8 text-[13px] shadow-card outline-none placeholder:text-ink-3 focus:ring-2 focus:ring-accent/40"
            />
            {!filters.search && (
              <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-ink-3">
                <Kbd>/</Kbd>
              </span>
            )}
          </label>

          <Popover
            align="end"
            className="w-64"
            trigger={({ toggle: open }) => (
              <Button onClick={open} className={cn(count > 0 && 'text-accent-ink ring-1 ring-accent/40')}>
                <ListFilter className="size-3.5" />
                <span className="hidden sm:inline">Filter</span>
                {count > 0 && (
                  <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10.5px] font-semibold text-white tabular">
                    {count}
                  </span>
                )}
              </Button>
            )}
          >
            <FilterGroup title="Priority">
              {PRIORITIES.map((p) => (
                <CheckRow key={p} checked={filters.priorities.includes(p)} onChange={() => toggle('priorities', p)}>
                  <PriorityIcon priority={p} /> {PRIORITY_META[p].label}
                </CheckRow>
              ))}
            </FilterGroup>
            {labels.length > 0 && (
              <FilterGroup title="Label">
                {labels.map((l) => (
                  <CheckRow key={l.id} checked={filters.labelIds.includes(l.id)} onChange={() => toggle('labelIds', l.id)}>
                    <span className="mx-[3px] size-2 rounded-full" style={{ backgroundColor: l.color }} /> {l.name}
                  </CheckRow>
                ))}
              </FilterGroup>
            )}
            {members.length > 0 && (
              <FilterGroup title="Assignee">
                {members.map((m) => (
                  <CheckRow key={m.id} checked={filters.memberIds.includes(m.id)} onChange={() => toggle('memberIds', m.id)}>
                    <Avatar member={m} size={16} /> {m.name}
                  </CheckRow>
                ))}
              </FilterGroup>
            )}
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
            <span className="hidden sm:inline">New task</span>
            <span className="hidden md:inline-flex">
              <Kbd>C</Kbd>
            </span>
          </Button>
        </div>
      </div>

      {/* Mobile search */}
      <label className="relative mt-3 block sm:hidden">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-ink-3" />
        <input
          value={filters.search}
          onChange={(e) => onFiltersChange({ ...filters, search: e.target.value })}
          placeholder="Search tasks"
          aria-label="Search tasks"
          className="h-9 w-full rounded-lg bg-surface pl-8 text-[14px] shadow-card outline-none placeholder:text-ink-3"
        />
      </label>

      <ActiveFilterChips filters={filters} onFiltersChange={onFiltersChange} members={members} labels={labels} />
    </div>
  )
})

function FilterGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="py-1">
      <p className="px-2 pt-1 pb-1 text-[11px] font-semibold tracking-[0.04em] text-ink-3 uppercase">{title}</p>
      {children}
    </div>
  )
}

function CheckRow({ checked, onChange, children }: { checked: boolean; onChange: () => void; children: ReactNode }) {
  return (
    <label className="flex h-8 cursor-pointer items-center gap-2 rounded-md px-2 text-[13px] hover:bg-surface-2">
      <input type="checkbox" checked={checked} onChange={onChange} className="size-3.5 accent-[var(--accent)]" />
      {children}
    </label>
  )
}

function ActiveFilterChips({ filters, onFiltersChange, members, labels }: Omit<ToolbarProps, 'onCreate' | 'onOpenMenu'>) {
  const chips: { key: string; label: ReactNode; remove: () => void }[] = [
    ...filters.priorities.map((p) => ({
      key: `p-${p}`,
      label: (
        <>
          <PriorityIcon priority={p} /> {PRIORITY_META[p].label}
        </>
      ),
      remove: () => onFiltersChange({ ...filters, priorities: filters.priorities.filter((x) => x !== p) }),
    })),
    ...filters.labelIds.flatMap((id) => {
      const l = labels.find((x) => x.id === id)
      return l
        ? [{
            key: `l-${id}`,
            label: (
              <>
                <span className="size-2 rounded-full" style={{ backgroundColor: l.color }} /> {l.name}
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
        <span key={c.key} className="inline-flex h-6 items-center gap-1.5 rounded-full bg-surface pr-1 pl-2 text-[12px] font-medium shadow-card">
          {c.label}
          <button type="button" onClick={c.remove} aria-label="Remove filter" className="inline-flex size-4 items-center justify-center rounded-full text-ink-3 hover:bg-surface-2 hover:text-ink">
            <X className="size-3" />
          </button>
        </span>
      ))}
      <button
        type="button"
        onClick={() => onFiltersChange({ ...EMPTY_FILTERS, search: filters.search })}
        className="h-6 px-1.5 text-[12px] font-medium text-ink-3 hover:text-ink"
      >
        Clear all
      </button>
    </div>
  )
}
