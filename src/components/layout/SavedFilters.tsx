import { Bookmark, X } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { cn } from '../../lib/cn'
import { isFiltering } from '../../lib/filters'
import { MAX_SAVED_FILTERS, MAX_SAVED_NAME, addSavedFilter, readSavedFilters, removeSavedFilter, sameFilters, sameSavedFilter, savedFilterAvailable, type SavedFilter } from '../../lib/savedFilters'
import type { Filters, Label, TeamMember } from '../../lib/types'
import { Button, IconButton } from '../ui/Button'

export function SavedFilters({ workspaceId, filters, onFiltersChange, members, labels }: {
  workspaceId: string; filters: Filters; onFiltersChange: (filters: Filters) => void
  members: TeamMember[]; labels: Label[]
}) {
  const [saved, setSaved] = useState(() => readSavedFilters(workspaceId))
  const [name, setName] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const duplicate = saved.some((entry) => entry.name.toLowerCase() === name.trim().toLowerCase())
  const available = (f: Filters) => savedFilterAvailable(f, members.map((m) => m.id), labels.map((l) => l.id))
  const canSave = isFiltering(filters) && available(filters) && saved.length < MAX_SAVED_FILTERS
  const apply = (entry: SavedFilter) => {
    const latest = readSavedFilters(workspaceId)
    setSaved(latest)
    const current = latest.find((f) => sameSavedFilter(f, entry))
    if (current && available(current.filters)) onFiltersChange(current.filters)
    else toast.error('Saved filter unavailable')
  }
  const remove = (entry: SavedFilter) => {
    const result = removeSavedFilter(workspaceId, entry)
    setSaved(result.saved)
    if (!result.removed) toast.error('Couldn’t remove saved filter')
  }
  const save = (e: FormEvent) => {
    e.preventDefault()
    if (!canSave || !name.trim() || duplicate) return
    const result = addSavedFilter(workspaceId, { name: name.trim(), filters })
    setSaved(result.saved)
    if (result.added) {
      setName('')
      input.current?.focus()
    } else toast.error('Couldn’t save filter')
  }

  return (
    <section aria-label="Saved filters" className="mt-1 border-t border-line px-2 py-2">
      <h2 className="mb-1 text-[12.5px] font-semibold text-ink-3">Saved filters</h2>
      {saved.length > 0 && (
        <ul className="space-y-1">
          {saved.map((entry) => {
            const enabled = available(entry.filters)
            return (
              <li key={entry.name} className="flex items-center gap-1">
                <button
                  type="button"
                  aria-pressed={enabled && sameFilters(entry.filters, filters)}
                  disabled={!enabled}
                  onClick={() => apply(entry)}
                  className={cn('flex min-h-9 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-left text-[13px] hover:bg-surface-2 disabled:opacity-60',
                    enabled && sameFilters(entry.filters, filters) && 'bg-accent-soft text-accent-ink')}
                >
                  <Bookmark className="size-3.5 shrink-0" aria-hidden />
                  <span className="min-w-0 break-words">{entry.name}{!enabled && <span className="block text-[11px]">Missing person or label</span>}</span>
                </button>
                <IconButton label={'Remove saved filter: ' + entry.name} onClick={() => remove(entry)}>
                  <X className="size-3.5" />
                </IconButton>
              </li>
            )
          })}
        </ul>
      )}
      {canSave ? (
        <form onSubmit={save} className="mt-2">
          <label htmlFor="saved-filter-name" className="block text-[12px] text-ink-2">Save current search and filters</label>
          <div className="mt-1 flex items-center gap-1">
            <input ref={input} id="saved-filter-name" value={name} maxLength={MAX_SAVED_NAME} onChange={(e) => setName(e.target.value)}
              placeholder="Filter name" className="h-8 min-w-0 flex-1 rounded-lg bg-surface-2 px-2 text-[13px] outline-none placeholder:text-ink-3 focus:ring-2 focus:ring-accent" />
            <Button size="sm" type="submit" variant="primary" disabled={!name.trim() || duplicate}>Save</Button>
          </div>
          {duplicate && <p role="status" className="mt-1 text-[12px] text-ink-3">Choose a different name.</p>}
        </form>
      ) : saved.length >= MAX_SAVED_FILTERS ? (
        <p className="text-[12px] text-ink-3">Remove a saved filter to make room for another.</p>
      ) : saved.length === 0 ? (
        <p className="text-[12px] text-ink-3">Choose a search or filter to save it here.</p>
      ) : null}
    </section>
  )
}
