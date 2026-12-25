import { ArrowDownToLine, ArrowUpToLine, CalendarDays, ClipboardCopy, Copy, Link, ListChecks, Timer, Trash2, X } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { toast } from 'sonner'
import { useDeleteTasks, useDuplicateTask, useMoveToColumnEdge, useReschedule, useSetStatus, useUpdateTask } from '../../hooks/queries'
import { PRIORITY_META, STATUS_META } from '../../lib/constants'
import { cn } from '../../lib/cn'
import { inDays } from '../../lib/dates'
import { toggleIn } from '../../lib/filters'
import { placeMenu, type Point } from '../../lib/menuPlace'
import { columnEdgePosition } from '../../lib/position'
import { taskBookmark } from '../../lib/taskLink'
import { taskSummary } from '../../lib/taskSummary'
import { PRIORITIES, STATUSES, type Label, type Task, type TeamMember } from '../../lib/types'
import { Avatar } from '../ui/Avatar'
import { PriorityIcon, StatusIcon } from '../ui/Badges'
import { IconButton } from '../ui/Button'
import { MenuButton } from '../ui/Popover'

const DUE = [
  { label: 'Today', days: 0 },
  { label: 'Tomorrow', days: 1 },
  { label: 'In a week', days: 7 },
]

interface TaskMenuProps {
  task: Task
  at: Point
  members: TeamMember[]
  labels: Label[]
  orderTasks?: Task[]
  onClose: (reveal?: boolean) => void
  onFocus: () => void
  onCalendar?: () => void
  /** Starts selecting several tasks, with this one ticked. */
  onSelect?: () => void
  /** A right-click outside: open the menu of whatever is there. */
  onContextMenu: (at: Point) => void
}

/** Change a task from the board without opening it (right-click, or M on a focused task). */
export function TaskMenu({ task, at, members, labels, orderTasks, onClose, onFocus, onCalendar, onSelect, onContextMenu }: TaskMenuProps) {
  const ref = useRef<HTMLDivElement>(null)
  const update = useUpdateTask()
  const setStatus = useSetStatus()
  const reschedule = useReschedule()
  const moveToEdge = useMoveToColumnEdge()
  const canMoveTop = orderTasks && columnEdgePosition(orderTasks, task, 'top') !== undefined
  const canMoveBottom = orderTasks && columnEdgePosition(orderTasks, task, 'bottom') !== undefined
  const { duplicate } = useDuplicateTask()
  const remove = useDeleteTasks()
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(taskBookmark(location.href, task.id))
      toast.success('Task link copied', { description: 'Opens on this board only.' })
    } catch {
      toast.error('Couldn’t copy the task link', { description: 'Open the task and copy its address instead.' })
    }
  }

  const copySummary = async () => {
    try {
      await navigator.clipboard.writeText(taskSummary(task, members, labels))
      toast.success('Task summary copied')
    } catch {
      toast.error('Couldn’t copy the task summary', { description: 'Open the task to copy its details instead.' })
    }
  }

  useLayoutEffect(() => {
    const el = ref.current!
    const { left, top } = placeMenu(at, { width: el.offsetWidth, height: el.offsetHeight }, { width: innerWidth, height: innerHeight })
    el.style.left = `${left}px`
    el.style.top = `${top}px`
  }, [at])

  useEffect(() => {
    ref.current?.focus({ preventScroll: true })
    const close = () => onClose()
    window.addEventListener('resize', close)
    return () => window.removeEventListener('resize', close)
  }, [onClose])

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') return onClose()
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1, Tab: e.shiftKey ? -1 : 1 }[e.key]
    if (!step) return
    e.preventDefault()
    const buttons = [...ref.current!.querySelectorAll('button')]
    const from = buttons.indexOf(document.activeElement as HTMLButtonElement)
    buttons[from < 0 && step < 0 ? buttons.length - 1 : (from + step + buttons.length) % buttons.length].focus()
  }

  /** One choice closes the menu; labels and people stay open to pick several. */
  const then = (run: () => void) => () => (onClose(), run())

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
        aria-label={`Change “${task.title}”`}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        className="scrollbar-thin animate-pop-in absolute max-h-[calc(100vh-16px)] w-[300px] overflow-y-auto rounded-xl bg-surface p-1.5 shadow-overlay outline-none"
      >
        <Group name="Status">
          {STATUSES.map((s) => (
            <Choice key={s} label={STATUS_META[s].label} on={task.status === s} onClick={then(() => setStatus(task, s))}>
              <StatusIcon status={s} size={17} />
            </Choice>
          ))}
        </Group>
        <Group name="Priority">
          {PRIORITIES.map((p) => (
            <Choice key={p} label={`${PRIORITY_META[p].label} priority`} on={task.priority === p} onClick={then(() => update(task.id, { priority: p }))}>
              <PriorityIcon priority={p} />
            </Choice>
          ))}
        </Group>
        <Group name="Due">
          {DUE.map(({ label, days }) => {
            const on = task.due_date === inDays(days)
            return (
              <Choice key={label} label={label} on={on} onClick={then(() => !on && reschedule(task, inDays(days)))}>
                <span className="text-[12.5px] whitespace-nowrap">{label}</span>
              </Choice>
            )
          })}
          {task.due_date && (
            <IconButton label="Remove due date" onClick={then(() => reschedule(task, null))}>
              <X className="size-3.5" />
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
            {members.map((m) => (
              <Choice key={m.id} label={m.name} on={task.assignee_ids.includes(m.id)} onClick={() => update(task.id, { assignee_ids: toggleIn(task.assignee_ids, m.id) })}>
                <Avatar member={m} size={20} />
              </Choice>
            ))}
          </Group>
        )}
        {labels.length > 0 && (
          <Group name="Labels">
            {labels.map((l) => (
              <Choice key={l.id} label={l.name} on={task.label_ids.includes(l.id)} onClick={() => update(task.id, { label_ids: toggleIn(task.label_ids, l.id) })}>
                <span className="size-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: l.color }} />
                <span className="max-w-28 truncate text-[12.5px]">{l.name}</span>
              </Choice>
            ))}
          </Group>
        )}
        <div className="mt-1 border-t border-line pt-1">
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
          <MenuButton icon={<Link className="size-4" />} onClick={then(() => void copyLink())}>
            Copy task link
          </MenuButton>
          <MenuButton icon={<ClipboardCopy className="size-4" />} onClick={then(() => void copySummary())}>
            Copy task summary
          </MenuButton>
          <MenuButton icon={<Copy className="size-4" />} onClick={then(() => void duplicate(task))}>
            Duplicate
          </MenuButton>
          <MenuButton icon={<Trash2 className="size-4" />} onClick={then(() => remove([task]))}>
            Delete
          </MenuButton>
        </div>
      </div>
    </div>,
    document.body,
  )
}

function Group({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={name} className="grid grid-cols-[52px_1fr] py-0.5 pl-2.5">
      <span className="pt-[7px] text-[12px] text-ink-3" aria-hidden>{name}</span>
      <div className="flex flex-wrap gap-0.5">{children}</div>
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
