import { CalendarDays, CircleDashed, Download, Flag, Link, Tag, Timer, Trash2, Users, X } from 'lucide-react'
import { useRef, useState, type ReactNode, type Ref } from 'react'
import { toast } from 'sonner'
import { countTasks, type BulkChange, type DueShift } from '../../lib/bulk'
import { PRIORITY_META, STATUS_META } from '../../lib/constants'
import { formatDue, inDays } from '../../lib/dates'
import { formatEstimate } from '../../lib/duration'
import { loggedTime } from '../../lib/estimate'
import { shareLink, TOO_LONG } from '../../lib/shareLink'
import { matchesWords, normalizeSearch } from '../../lib/taskSearch'
import { PRIORITIES, STATUSES, type Label, type Task, type TeamMember } from '../../lib/types'
import { MenuItem } from '../task/fields'
import { Avatar } from '../ui/Avatar'
import { PriorityIcon, StatusIcon } from '../ui/Badges'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Overlay'
import { Popover } from '../ui/Popover'
import { OpenWorkload } from '../ui/OpenWorkload'

const SHIFTS: { days: DueShift; label: string }[] = [
  { days: -1, label: '1 day earlier' }, { days: 1, label: '1 day later' },
  { days: -7, label: '1 week earlier' }, { days: 7, label: '1 week later' },
]

interface SelectionBarProps {
  selected: Task[]
  total: number
  members: TeamMember[]
  labels: Label[]
  /** Focused when selecting starts, so the keyboard carries on from here. */
  selectAllRef: Ref<HTMLInputElement>
  onSelectAll: (on: boolean) => void
  /** `done` finishes the sentence "3 tasks …", for the confirmation message. */
  onChange: (change: BulkChange, done: string) => void
  /** Opens Focus on the unfinished ones, one after another. */
  onFocus: (ids: string[]) => void
  onExport?: () => void
  onDelete: () => void
  onClose: () => void
}

/** Sits above the list while selecting: how many tasks are ticked and what to do with them. */
export function SelectionBar({ selected, total, members, labels, selectAllRef, onSelectAll, onChange, onFocus, onExport, onDelete, onClose }: SelectionBarProps) {
  const count = selected.length
  const none = count === 0
  const logged = loggedTime(selected)
  const loggedLabel = `${formatEstimate(logged.minutes)} logged on ${logged.logged} of ${count} selected ${count === 1 ? 'task' : 'tasks'}`
  const open = selected.filter((t) => t.status !== 'done').map((t) => t.id)
  const setDue = (due: string | null) => onChange({ due_date: due }, due ? `due ${formatDue(due)}` : 'without a due date')
  const [manualShare, setManualShare] = useState<{ url: string; notice: string; opener?: HTMLButtonElement } | null>(null)
  const [sharing, setSharing] = useState(false)
  const shareButton = useRef<HTMLButtonElement>(null)
  const shareBox = useRef<HTMLTextAreaElement>(null)
  const share = async () => {
    if (sharing) return
    const opener = shareButton.current ?? undefined
    setSharing(true)
    const notice = `Anyone who opens it can add a copy of ${count === 1 ? 'this task' : `these ${countTasks(count)}`}.`
    const link = shareLink(location.href, selected, members, labels)
    const content = link.then((text) => new Blob([text], { type: 'text/plain' }))
    // Some browsers reject the clipboard call before reading the promised content.
    // The same link is still usable below; don't leave that rejection unhandled.
    void content.catch(() => {})
    try {
      // Safari only copies right after a click, so it's handed the link before it's ready.
      await navigator.clipboard.write([new ClipboardItem({ 'text/plain': content })])
      toast.success('Link copied', { description: notice })
    } catch {
      try {
        setManualShare({ url: await link, notice, opener })
      } catch (error) {
        const tooLong = error instanceof Error && error.message === TOO_LONG
        toast.error('Couldn’t copy a link', { description: tooLong ? 'That’s too much for one link. Select fewer tasks.' : 'Export them instead.' })
      }
    } finally {
      setSharing(false)
    }
  }
  return (
    <div role="group" aria-label="Selected tasks" className="sticky top-0 z-20 -mx-1 mb-2 flex flex-wrap items-center gap-y-1.5 rounded-xl bg-surface p-2 shadow-card-hover">
      <label className="flex h-8 cursor-pointer items-center gap-2.5 pr-1 pl-2 text-[13.5px] font-medium">
        <input
          ref={selectAllRef}
          type="checkbox"
          aria-label="Select all"
          checked={count > 0 && count === total}
          onChange={() => onSelectAll(count < total)}
          className="size-4 accent-[var(--accent)]"
        />
        <span role="status" className="tabular whitespace-nowrap">{none ? 'Select tasks' : `${count} selected`}</span>
        <OpenWorkload tasks={selected} className="shrink-0 border-l border-line pl-2.5" />
      </label>
      {logged.logged > 0 && (
        <span role="img" aria-label={loggedLabel} title={loggedLabel}
          className="min-w-0 border-l border-line px-2.5 text-[12px] font-medium text-ink-2 tabular">
          {formatEstimate(logged.minutes)} logged{logged.logged < count && ` (${logged.logged}/${count})`}
        </span>
      )}
      <Menu icon={<CircleDashed className="size-3.5" />} label="Status" disabled={none}>
        {(close) =>
          STATUSES.map((s) => (
            <MenuItem key={s} onClick={() => (close(), onChange({ status: s }, `moved to ${STATUS_META[s].label}`))}>
              <StatusIcon status={s} />
              {STATUS_META[s].label}
            </MenuItem>
          ))
        }
      </Menu>
      <Menu icon={<Flag className="size-3.5" />} label="Priority" disabled={none}>
        {(close) =>
          PRIORITIES.map((p) => (
            <MenuItem key={p} onClick={() => (close(), onChange({ priority: p }, `set to ${PRIORITY_META[p].label.toLowerCase()} priority`))}>
              <PriorityIcon priority={p} />
              {PRIORITY_META[p].label}
            </MenuItem>
          ))
        }
      </Menu>
      <Menu icon={<CalendarDays className="size-3.5" />} label="Due date" disabled={none} panelClassName="w-60">
        {(close) => (
          <>
            <MenuItem onClick={() => (close(), setDue(inDays(0)))}>Today</MenuItem>
            <MenuItem onClick={() => (close(), setDue(inDays(1)))}>Tomorrow</MenuItem>
            <MenuItem onClick={() => (close(), setDue(inDays(7)))}>In a week</MenuItem>
            <form
              className="flex items-center gap-1.5 px-1 py-1"
              onSubmit={(e) => {
                e.preventDefault()
                const due = new FormData(e.currentTarget).get('due')
                if (typeof due !== 'string' || !due) return
                close()
                setDue(due)
              }}
            >
              <input type="date" name="due" required aria-label="Other due date" className="h-8 rounded-lg bg-surface-2 px-2 text-[13px] text-ink" />
              <Button type="submit" size="sm">Set</Button>
            </form>
            <MenuItem onClick={() => (close(), setDue(null))}>Remove due date</MenuItem>
            {selected.some((task) => task.status !== 'done' && task.due_date) && (
              <div role="group" aria-label="Shift open due dates" className="mt-1 border-t border-line px-1 pt-1.5">
                <p className="px-1 pb-1 text-[12px] font-semibold text-ink-3" aria-hidden>Shift open due dates</p>
                <div className="grid grid-cols-2 gap-1">
                  {SHIFTS.map(({ days, label }) => (
                    <button key={days} type="button"
                      className="min-h-9 rounded-md bg-surface-2 px-2 text-[12.5px] font-medium text-ink hover:bg-accent-soft hover:text-accent-ink"
                      onClick={() => (close(), onChange({ shiftDueBy: days }, `shifted ${label}`))}>
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </Menu>
      {labels.length > 0 && (
        <Menu icon={<Tag className="size-3.5" />} label="Labels" disabled={none} focusOnChoose>
          {(close) => (
            <SearchableBulkChoices noun="labels" items={labels}>
              {(visible) => (
                <>
                  {visible.filter((l) => selected.some((t) => !t.label_ids.includes(l.id))).map((l) => (
                    <MenuItem key={`add-${l.id}`} onClick={() => (close(), onChange({ addLabel: l.id }, `labeled ${l.name}`))}>
                      <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: l.color }} />
                      <span className="min-w-0 truncate" title={l.name}>Add {l.name}</span>
                    </MenuItem>
                  ))}
                  {visible.filter((l) => selected.some((t) => t.label_ids.includes(l.id))).map((l) => (
                    <MenuItem key={`remove-${l.id}`} onClick={() => (close(), onChange({ removeLabel: l.id }, `without the ${l.name} label`))}>
                      <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: l.color }} />
                      <span className="min-w-0 truncate" title={l.name}>Remove {l.name}</span>
                    </MenuItem>
                  ))}
                </>
              )}
            </SearchableBulkChoices>
          )}
        </Menu>
      )}
      {members.length > 0 && (
        <Menu icon={<Users className="size-3.5" />} label="People" disabled={none} focusOnChoose>
          {(close) => (
            <SearchableBulkChoices noun="people" items={members}>
              {(visible) => (
                <>
                  {visible.filter((m) => selected.some((t) => !t.assignee_ids.includes(m.id))).map((m) => (
                    <MenuItem key={`add-${m.id}`} onClick={() => (close(), onChange({ addMember: m.id }, `assigned to ${m.name}`))}>
                      <span aria-hidden className="shrink-0"><Avatar member={m} size={20} /></span>
                      <span className="min-w-0 truncate" title={m.name}>Assign {m.name}</span>
                    </MenuItem>
                  ))}
                  {visible.filter((m) => selected.some((t) => t.assignee_ids.includes(m.id))).map((m) => (
                    <MenuItem key={`remove-${m.id}`} onClick={() => (close(), onChange({ removeMember: m.id }, `unassigned from ${m.name}`))}>
                      <span aria-hidden className="shrink-0"><Avatar member={m} size={20} /></span>
                      <span className="min-w-0 truncate" title={m.name}>Remove {m.name}</span>
                    </MenuItem>
                  ))}
                </>
              )}
            </SearchableBulkChoices>
          )}
        </Menu>
      )}
      <Button size="sm" variant="ghost" disabled={open.length === 0} onClick={() => onFocus(open)}>
        <Timer className="size-3.5" />
        Focus
      </Button>
      <Button size="sm" variant="ghost" ref={shareButton} disabled={none || sharing} onClick={() => void share()} title="Copy a link that gives someone a copy of these tasks">
        <Link className="size-3.5" />
        Share
      </Button>
      {onExport && (
        <Button size="sm" variant="ghost" disabled={none} onClick={onExport} aria-label="Export CSV" title="Export selected tasks to CSV">
          <Download className="size-3.5" />
          Export
        </Button>
      )}
      <Button size="sm" variant="ghost" disabled={none} onClick={onDelete}>
        <Trash2 className="size-3.5" />
        Delete
      </Button>
      <Button size="sm" variant="ghost" className="ml-auto" onClick={onClose}>
        <X className="size-3.5" />
        Done
      </Button>
      {manualShare && (
        <Modal label="Share link" onClose={() => setManualShare(null)} returnFocus={manualShare.opener}>
          <div className="p-5">
            <h2 className="font-display text-[20px] font-bold tracking-[-0.015em]">Share link</h2>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-2">Copy the link yourself. {manualShare.notice}</p>
            <textarea
              ref={shareBox}
              aria-label="Share link"
              readOnly
              autoFocus
              rows={3}
              value={manualShare.url}
              onFocus={(e) => e.currentTarget.select()}
              className="scrollbar-thin mt-3 block w-full resize-none rounded-xl bg-surface-2 px-3 py-2.5 text-base leading-relaxed break-all outline-none focus:ring-2 focus:ring-accent sm:text-[14px]"
            />
            <div className="mt-4 flex justify-end gap-2">
              <Button className="pointer-coarse:min-h-11" onClick={() => {
                const box = shareBox.current
                box?.focus({ preventScroll: true })
                box?.select()
              }}>Select link</Button>
              <Button variant="primary" className="pointer-coarse:min-h-11" onClick={() => setManualShare(null)}>Done</Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}

/** Search both actions by name, keeping short menus as they were. Mounted only while the menu is open. */
function SearchableBulkChoices<T extends { name: string }>({ items, noun, children }: {
  items: T[]; noun: 'people' | 'labels'; children: (visible: T[]) => ReactNode
}) {
  const [query, setQuery] = useState('')
  const long = items.length > 8
  const words = long ? normalizeSearch(query).split(' ').filter(Boolean) : []
  const visible = items.filter((item) => matchesWords(words, normalizeSearch(item.name)))
  return (
    <>
      {long && (
        <div className="sticky top-0 z-10 bg-surface pb-1">
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)}
            aria-label={`Find ${noun}`} placeholder={`Find ${noun}`}
            className="h-9 w-full min-w-0 rounded-lg bg-surface-2 px-2.5 text-base outline-none placeholder:text-ink-3 focus:ring-2 focus:ring-accent sm:text-[13px] pointer-coarse:h-11" />
        </div>
      )}
      {children(visible)}
      {words.length > 0 && visible.length === 0 && <p aria-live="polite" className="px-2 py-1 text-[12.5px] text-ink-3">No matches</p>}
    </>
  )
}

function Menu({ icon, label, disabled, panelClassName = '', focusOnChoose, children }: { icon: ReactNode; label: string; disabled: boolean; panelClassName?: string; focusOnChoose?: boolean; children: (close: () => void) => ReactNode }) {
  const trigger = useRef<HTMLButtonElement>(null)
  return (
    <Popover
      className={`scrollbar-thin max-h-72 max-w-[min(280px,calc(100vw-2rem))] overflow-y-auto ${panelClassName}`}
      trigger={({ open, toggle }) => (
        <Button ref={trigger} size="sm" variant="ghost" disabled={disabled} aria-expanded={open} onClick={toggle}>
          {icon}
          {label}
        </Button>
      )}
    >
      {(close) => children(() => {
        close()
        if (focusOnChoose) trigger.current?.focus({ preventScroll: true })
      })}
    </Popover>
  )
}
