import { ArrowDownToLine, ArrowUpToLine, CalendarDays, ClipboardCopy, Copy, Link, ListChecks, PencilLine, Timer, Trash2, X } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { toast } from 'sonner'
import { useDeleteTasks, useDuplicateTask, useMoveToColumnEdge, useReschedule, useSetStatus, useUpdateTask } from '../../hooks/queries'
import { PRIORITY_META, STATUS_META } from '../../lib/constants'
import { cn } from '../../lib/cn'
import { formatDue, inDays } from '../../lib/dates'
import { toggleIn } from '../../lib/filters'
import { placeMenu, type Point, type TaskPart } from '../../lib/menuPlace'
import { columnEdgePosition } from '../../lib/position'
import { taskBookmark } from '../../lib/taskLink'
import { taskSummary } from '../../lib/taskSummary'
import { PRIORITIES, STATUSES, type Label, type Priority, type Task, type TeamMember } from '../../lib/types'
import { Avatar } from '../ui/Avatar'
import { PriorityIcon, StatusIcon } from '../ui/Badges'
import { Button, IconButton } from '../ui/Button'
import { Modal } from '../ui/Overlay'
import { MenuButton } from '../ui/Popover'
import { LabelPicker, MemberPicker, MenuItem } from './fields'

const DUE = [
  { label: 'Today', days: 0 },
  { label: 'Tomorrow', days: 1 },
  { label: 'In a week', days: 7 },
]

interface TaskMenuProps {
  task: Task
  at: Point
  /** Only the choices for this part. */
  part?: TaskPart
  /** What it waits on. */
  waitsOn?: Task[]
  onOpen: (id: string) => void
  members: TeamMember[]
  labels: Label[]
  orderTasks?: Task[]
  onClose: (reveal?: boolean) => void
  onFocus: () => void
  onCalendar?: () => void
  /** Types over the title in place. */
  onRename?: () => void
  /** Starts selecting several tasks, with this one ticked. */
  onSelect?: () => void
  /** A right-click outside: open the menu of whatever is there. */
  onContextMenu: (at: Point) => void
}

/** Change a task from the board without opening it (right-click, or M on a focused task). */
export function TaskMenu({ task, at, part, waitsOn = [], onOpen, members, labels, orderTasks, onClose, onFocus, onCalendar, onRename, onSelect, onContextMenu }: TaskMenuProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [only, setOnly] = useState(part)
  const update = useUpdateTask()
  const setStatus = useSetStatus()
  const reschedule = useReschedule()
  const moveToEdge = useMoveToColumnEdge()
  const canMoveTop = orderTasks && columnEdgePosition(orderTasks, task, 'top') !== undefined
  const canMoveBottom = orderTasks && columnEdgePosition(orderTasks, task, 'bottom') !== undefined
  const { duplicate } = useDuplicateTask()
  const remove = useDeleteTasks()
  const [manualCopy, setManualCopy] = useState<{ title: string; text: string; notice?: string } | null>(null)
  const copying = useRef(false)
  const copyTask = async (kind: 'link' | 'summary') => {
    if (copying.current) return
    const title = kind === 'link' ? 'Task link' : 'Task summary'
    const text = kind === 'link' ? taskBookmark(location.href, task.id) : taskSummary(task, members, labels)
    const notice = kind === 'link' ? 'Opens on this board only.' : undefined
    copying.current = true
    try {
      await navigator.clipboard.writeText(text)
      if (!ref.current) return
      onClose()
      toast.success(`${title} copied`, { description: notice })
    } catch {
      // The menu may have been dismissed while waiting for clipboard access.
      if (ref.current) setManualCopy({ title, text, notice })
    } finally {
      copying.current = false
    }
  }

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const place = () => {
      const { left, top } = placeMenu(at, { width: el.offsetWidth, height: el.offsetHeight }, { width: innerWidth, height: innerHeight })
      el.style.left = `${left}px`
      el.style.top = `${top}px`
    }
    place()
    if ((only === 'people' && members.length > 8) || (!only && (members.length > 8 || labels.length > 8))) {
      // Searching and expanding a picker can change the menu's height.
      const resize = new ResizeObserver(place)
      resize.observe(el)
      return () => resize.disconnect()
    }
  }, [at, only, members.length, labels.length])

  useEffect(() => {
    if (manualCopy) return
    ref.current?.focus({ preventScroll: true })
    const close = () => onClose()
    window.addEventListener('resize', close)
    return () => window.removeEventListener('resize', close)
  }, [manualCopy, only, onClose])

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') return onClose()
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1, Tab: e.shiftKey ? -1 : 1 }[e.key]
    // Inputs keep their native arrow keys; the people search still traps Tab.
    if (!step || (e.target instanceof HTMLInputElement && !(e.target.type === 'search' && e.key === 'Tab'))) return
    e.preventDefault()
    const buttons = [...ref.current!.querySelectorAll<HTMLElement>('button, input')]
    const from = buttons.indexOf(document.activeElement as HTMLElement)
    buttons[from < 0 && step < 0 ? buttons.length - 1 : (from + step + buttons.length) % buttons.length].focus()
  }

  /** One choice closes the menu; labels and people stay open to pick several. */
  const then = (run: () => void) => () => (onClose(), run())
  const setPriority = (priority: Priority) => then(() => priority !== task.priority && update(task.id, { priority }))()
  const togglePerson = (id: string) => update(task.id, { assignee_ids: toggleIn(task.assignee_ids, id) })
  const setDue = (due: string | null) => then(() => due !== task.due_date && reschedule(task, due))()

  if (manualCopy) return <ManualTaskCopy {...manualCopy} onClose={() => onClose()} />

  return createPortal(
    <div
      className="fixed inset-0 z-40"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      onContextMenu={(e) => {
        e.preventDefault()
        if (e.target === e.currentTarget) onContextMenu({ x: e.clientX, y: e.clientY })
      }}
    >
      <div
        ref={ref}
        role="dialog"
        aria-label={only === 'waiting' ? `“${task.title}” waits on` : `Change “${task.title}”`}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        className={cn('scrollbar-thin animate-pop-in absolute max-h-[calc(100vh-16px)] overflow-y-auto rounded-xl bg-surface p-1.5 shadow-overlay outline-none', only && only !== 'waiting' ? 'w-60' : 'w-[300px]')}
      >
        {only === 'waiting' ? <>
          <p aria-hidden className="px-2 pt-1 pb-0.5 text-[12px] text-ink-3">Waits on</p>
          {waitsOn.map((t) => (
            <MenuItem key={t.id} onClick={() => onOpen(t.id)}>
              <StatusIcon status={t.status} />
              <span className="min-w-0 truncate" title={t.title}>{t.title}</span>
              {t.due_date && (
                <span className={cn('ml-auto shrink-0 text-[12px] tabular', task.due_date && t.due_date > task.due_date ? 'text-danger' : 'text-ink-3')}>{formatDue(t.due_date)}</span>
              )}
            </MenuItem>
          ))}
        </>
        : only === 'due' ? <DueChoices value={task.due_date} onPick={setDue} />
        : only === 'priority' ? PRIORITIES.map((p) => (
          <MenuItem key={p} selected={task.priority === p} onClick={() => setPriority(p)}>
            <span aria-hidden className="inline-flex"><PriorityIcon priority={p} /></span> {PRIORITY_META[p].label}
          </MenuItem>
        ))
        : only === 'people' && members.length > 8 ? (
          <div className="p-1">
            <MemberPicker members={members} value={task.assignee_ids} onChange={(assignee_ids) => update(task.id, { assignee_ids })} />
          </div>
        )
        : only === 'people' ? members.map((m) => (
          <MenuItem key={m.id} selected={task.assignee_ids.includes(m.id)} onClick={() => togglePerson(m.id)}>
            <span aria-hidden className="inline-flex"><Avatar member={m} size={20} /></span> <span className="min-w-0 truncate">{m.name}</span>
          </MenuItem>
        ))
        : <>
        <Group name="Status">
          {STATUSES.map((s) => (
            <Choice key={s} label={STATUS_META[s].label} on={task.status === s} onClick={then(() => setStatus(task, s))}>
              <StatusIcon status={s} size={17} />
            </Choice>
          ))}
        </Group>
        <Group name="Priority">
          {PRIORITIES.map((p) => (
            <Choice key={p} label={`${PRIORITY_META[p].label} priority`} on={task.priority === p} onClick={() => setPriority(p)}>
              <PriorityIcon priority={p} />
            </Choice>
          ))}
        </Group>
        <Group name="Due">
          {DUE.map(({ label, days }) => {
            const on = task.due_date === inDays(days)
            return (
              <Choice key={label} label={label} on={on} onClick={() => setDue(inDays(days))}>
                <span className="text-[12.5px] whitespace-nowrap">{label}</span>
              </Choice>
            )
          })}
          {/* A task with a date has it on the card, ready to click. */}
          {task.due_date ? (
            <IconButton label="Remove due date" onClick={() => setDue(null)}>
              <X className="size-3.5" />
            </IconButton>
          ) : (
            <IconButton label="Pick a date" onClick={() => setOnly('due')}>
              <CalendarDays className="size-3.5" />
            </IconButton>
          )}
        </Group>
        {(canMoveTop || canMoveBottom) && (
          <Group name="Order">
            {canMoveTop && (
              <button type="button" aria-label="Move to top of column" onClick={() => (onClose(true), moveToEdge(task, 'top'))}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-[12.5px] font-medium text-ink-2 hover:bg-surface-2 hover:text-ink">
                <ArrowUpToLine className="size-3.5" aria-hidden /> Top
              </button>
            )}
            {canMoveBottom && (
              <button type="button" aria-label="Move to bottom of column" onClick={() => (onClose(true), moveToEdge(task, 'bottom'))}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-[12.5px] font-medium text-ink-2 hover:bg-surface-2 hover:text-ink">
                <ArrowDownToLine className="size-3.5" aria-hidden /> Bottom
              </button>
            )}
          </Group>
        )}
        {members.length > 0 && (
          <Group name="People">
            {members.length > 8 ? (
              <div className="w-full min-w-0">
                <MemberPicker members={members} value={task.assignee_ids} onChange={(assignee_ids) => update(task.id, { assignee_ids })} />
              </div>
            ) : members.map((m) => (
              <Choice key={m.id} label={m.name} on={task.assignee_ids.includes(m.id)} onClick={() => togglePerson(m.id)}>
                <Avatar member={m} size={20} />
              </Choice>
            ))}
          </Group>
        )}
        {labels.length > 0 && (
          <Group name="Labels">
            {labels.length > 8 ? (
              <div className="w-full min-w-0">
                <LabelPicker labels={labels} value={task.label_ids} onChange={(label_ids) => update(task.id, { label_ids })} />
              </div>
            ) : labels.map((l) => (
              <Choice key={l.id} label={l.name} on={task.label_ids.includes(l.id)} onClick={() => update(task.id, { label_ids: toggleIn(task.label_ids, l.id) })}>
                <span className="size-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: l.color }} />
                <span className="max-w-28 truncate text-[12.5px]">{l.name}</span>
              </Choice>
            ))}
          </Group>
        )}
        <div className="mt-1 border-t border-line pt-1">
          {onRename && (
            <MenuButton icon={<PencilLine className="size-4" />} onClick={onRename}>
              Rename
            </MenuButton>
          )}
          <MenuButton icon={<Timer className="size-4" />} onClick={then(onFocus)}>
            Focus
          </MenuButton>
          {onSelect && (
            <MenuButton icon={<ListChecks className="size-4" />} onClick={then(onSelect)}>
              Select
            </MenuButton>
          )}
          {onCalendar && (
            <MenuButton icon={<CalendarDays className="size-4" />} onClick={onCalendar}>
              Show on calendar
            </MenuButton>
          )}
          <MenuButton icon={<Link className="size-4" />} onClick={() => void copyTask('link')}>
            Copy task link
          </MenuButton>
          <MenuButton icon={<ClipboardCopy className="size-4" />} onClick={() => void copyTask('summary')}>
            Copy task summary
          </MenuButton>
          <MenuButton icon={<Copy className="size-4" />} onClick={then(() => void duplicate(task))}>
            Duplicate
          </MenuButton>
          <MenuButton icon={<Trash2 className="size-4" />} onClick={then(() => remove([task]))}>
            Delete
          </MenuButton>
        </div>
        </>}
      </div>
    </div>,
    document.body,
  )
}

function DueChoices({ value, onPick }: { value: string | null; onPick: (due: string | null) => void }) {
  return (
    <>
      {DUE.map(({ label, days }) => (
        <MenuItem key={label} selected={value === inDays(days)} onClick={() => onPick(inDays(days))}>{label}</MenuItem>
      ))}
      <form
        className="flex items-center gap-1.5 p-1"
        onSubmit={(e) => {
          e.preventDefault()
          const due = new FormData(e.currentTarget).get('due')
          if (typeof due === 'string' && due) onPick(due)
        }}
      >
        <input type="date" name="due" required defaultValue={value ?? ''} aria-label="Due date" className="h-9 min-w-0 flex-1 rounded-lg bg-surface-2 px-2 text-base text-ink tabular sm:text-[13px]" />
        <Button type="submit" size="sm">Set</Button>
      </form>
      {value && <MenuItem onClick={() => onPick(null)}>Remove due date</MenuItem>}
    </>
  )
}

/** Clipboard permissions vary by browser. The exact same text is available for manual copying. */
function ManualTaskCopy({ title, text, notice, onClose }: { title: string; text: string; notice?: string; onClose: () => void }) {
  const box = useRef<HTMLTextAreaElement>(null)
  const select = () => {
    box.current?.focus({ preventScroll: true })
    box.current?.select()
  }
  return (
    <Modal label={title} onClose={onClose} className="max-w-[520px]">
      <div className="p-5">
        <h2 className="font-display text-[20px] font-bold tracking-[-0.015em]">{title}</h2>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-2">Copy the text yourself. {notice && <span>{notice}</span>}</p>
        <textarea
          ref={box}
          aria-label={title}
          readOnly
          autoFocus
          rows={notice ? 3 : 9}
          value={text}
          onFocus={(e) => e.currentTarget.select()}
          className="scrollbar-thin mt-3 block max-h-[50vh] w-full resize-none rounded-xl bg-surface-2 px-3 py-2.5 text-base leading-relaxed break-all outline-none focus:ring-2 focus:ring-accent sm:text-[14px]"
        />
        <div className="mt-4 flex justify-end gap-2">
          <Button className="pointer-coarse:min-h-11" onClick={select}>Select text</Button>
          <Button variant="primary" className="pointer-coarse:min-h-11" onClick={onClose}>Done</Button>
        </div>
      </div>
    </Modal>
  )
}

function Group({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={name} className="grid grid-cols-[52px_minmax(0,1fr)] py-0.5 pl-2.5">
      <span className="pt-[7px] text-[12px] text-ink-3" aria-hidden>{name}</span>
      <div className="flex min-w-0 flex-wrap gap-0.5">{children}</div>
    </div>
  )
}

function Choice({ label, on, onClick, children }: { label: string; on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        'inline-flex h-8 min-w-8 items-center justify-center gap-1.5 rounded-lg px-1.5 font-medium',
        on ? 'bg-accent-soft text-accent-ink ring-1 ring-accent/40 ring-inset' : 'text-ink-2 hover:bg-surface-2 hover:text-ink',
      )}
    >
      <span className="sr-only">{label}</span>
      <span aria-hidden className="inline-flex items-center gap-1.5">{children}</span>
    </button>
  )
}
