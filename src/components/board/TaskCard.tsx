import { useDraggable } from '@dnd-kit/core'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { AlignLeft, Check, ChevronDown, Clock, Hourglass, ListChecks, MessageSquare, Repeat as RepeatIcon, Timer } from 'lucide-react'
import { memo, useId, useMemo, useState, type KeyboardEvent, type SyntheticEvent } from 'react'
import { useUpdateTask } from '../../hooks/queries'
import { useRenaming } from '../../hooks/useRenaming'
import { parseDescription, toggleChecklistItem, type ChecklistItem } from '../../lib/checklist'
import { cn } from '../../lib/cn'
import { dueBefore } from '../../lib/dateOrder'
import { formatEstimate } from '../../lib/duration'
import type { Point, TaskPart } from '../../lib/menuPlace'
import { isArrowKey } from '../../lib/nextTask'
import { repeatLabel } from '../../lib/repeat'
import { stuckLabel } from '../../lib/stuck'
import type { Label, Repeat, Task, TeamMember } from '../../lib/types'
import { RenameTask } from '../task/RenameTask'
import { TouchTaskMenuButton, type OpenTaskMenu } from '../task/TouchTaskMenuButton'
import { PeopleButton } from '../ui/Avatar'
import { CompleteButton, DueBadge, LabelDot, LabelPill, PartButton, PriorityButton } from '../ui/Badges'
import { MatchedLine, Marked } from '../ui/Marked'

export interface CardLookups {
  members: Map<string, TeamMember>
  labels: Map<string, Label>
  /** Tasks that can't start yet, with what they wait on. */
  waiting: Map<string, Task[]>
  /** Days each stuck task has sat in its column. */
  stuck: Map<string, number>
  /** Titles and the essentials only, to fit more tasks. */
  small?: boolean
}

interface CardBodyProps extends CardLookups {
  task: Task
  onToggleDone?: (task: Task) => void
  onMenu?: OpenTaskMenu
  /** Shows a tick box in place of the circle. Left out when not selecting. */
  ticked?: boolean
  /** Its place on screen, when a task shows in several rows of the board. */
  row?: string
}

/** Keeps a press on a button inside the card from dragging or opening the card. */
const ownPress = {
  onMouseDown: (e: SyntheticEvent) => e.stopPropagation(),
  onTouchStart: (e: SyntheticEvent) => e.stopPropagation(),
  onKeyDown: (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') e.stopPropagation()
  },
}

/** The card itself — reused by the sortable item and the drag overlay, which has no buttons to press. */
export const TaskCardBody = memo(function TaskCardBody({ task, members, labels, waiting, stuck, small, onToggleDone, onMenu, ticked, row }: CardBodyProps) {
  const taskLabels = task.label_ids.map((id) => labels.get(id)).filter((l): l is Label => !!l)
  const assignees = task.assignee_ids.map((id) => members.get(id)).filter((m): m is TeamMember => !!m)
  const { prose, items, repeat, estimate, spent } = useMemo(() => parseDescription(task.description), [task.description])
  const done = task.status === 'done'
  const waitsOn = waiting.get(task.id)
  const [stepsOpen, setStepsOpen] = useState(false)
  const stepsId = useId()
  const renaming = useRenaming(task.id, row)
  const pick = (part: TaskPart) => onMenu && ((at: Point) => onMenu(task.id, at, part))

  return (
    <>
      <div className="flex items-start gap-2.5">
        <span className="mt-px inline-flex">
          {ticked === undefined ? (
            <CompleteButton status={task.status} title={task.title} onToggle={() => onToggleDone?.(task)} />
          ) : (
            <span aria-hidden className={cn('inline-flex size-[18px] items-center justify-center rounded-[5px] border-[1.5px] text-white', ticked ? 'border-accent bg-accent' : 'border-ink-3')}>
              {ticked && <Check className="size-3" strokeWidth={3.5} />}
            </span>
          )}
        </span>
        {renaming && onMenu ? (
          <RenameTask task={task} onDone={renaming.onDone} />
        ) : (
          <p className={cn('min-w-0 flex-1 text-[14px] leading-snug font-medium break-words', done ? 'text-ink-3 line-through decoration-ink-3/40' : 'text-ink')}>
            <Marked text={task.title} />
          </p>
        )}
        {small && <PeopleButton members={assignees} size={20} onPick={pick('people')} />}
        {/* The button reaches past a one-line title, so it lines up without making the card taller. */}
        {onMenu && <span className="contents [&>button]:-mt-2 [&>button]:-mb-2.5"><TouchTaskMenuButton task={task} onMenu={onMenu} /></span>}
      </div>
      <MatchedLine task={task} className="mt-1.5 line-clamp-2" />
      {!small && taskLabels.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1">
          {taskLabels.map((l) => (
            <LabelPill key={l.id} label={l} />
          ))}
        </div>
      )}
      {/* Empty when a task has no details, so simple cards stay small. */}
      <div className={cn('flex flex-wrap items-center gap-x-2 empty:hidden', small ? 'mt-1 gap-y-1 pl-7' : 'mt-2.5 gap-y-1.5')}>
        {small && taskLabels.map((l) => <LabelDot key={l.id} label={l} />)}
        {/* Normal is the default, so only the exceptions are worth showing. */}
        {task.priority !== 'normal' && <PriorityButton priority={task.priority} onPick={pick('priority')} />}
        {task.due_date && <DueBadge due={task.due_date} status={task.status} onPick={pick('due')} />}
        {(estimate || spent) && <EstimateMark minutes={estimate} spent={spent} />}
        {waitsOn && <WaitingMark task={task} on={waitsOn} onPick={pick('waiting')} />}
        <StuckMark days={stuck.get(task.id)} />
        {repeat && <RepeatMark repeat={repeat} />}
        {items.length > 0 &&
          (onToggleDone && !small ? (
            <button
              type="button"
              aria-label={`Checklist ${items.filter((i) => i.done).length}/${items.length}`}
              aria-expanded={stepsOpen}
              aria-controls={stepsOpen ? stepsId : undefined}
              {...ownPress}
              onClick={(e) => (e.stopPropagation(), setStepsOpen(!stepsOpen))}
              className="-my-1 -ml-1 inline-flex h-7 items-center gap-0.5 rounded-md px-1 text-ink-3 hover:bg-surface-2 hover:text-ink pointer-coarse:-my-2 pointer-coarse:h-9 pointer-coarse:px-2"
            >
              <ChecklistCount items={items} />
              <ChevronDown className={cn('size-3 transition-transform', stepsOpen && 'rotate-180')} aria-hidden />
            </button>
          ) : (
            <ChecklistCount items={items} />
          ))}
        {!small && prose && items.length === 0 && <AlignLeft className="size-3.5 text-ink-3" aria-label="Has description" />}
        {!small && task.comment_count > 0 && (
          <span className="inline-flex items-center gap-1 text-[12px] text-ink-3 tabular" title={`${task.comment_count} ${task.comment_count === 1 ? 'comment' : 'comments'}`}>
            <MessageSquare className="size-3.5" aria-hidden />
            {task.comment_count}
          </span>
        )}
        {!small && assignees.length > 0 && (
          <div className="ml-auto">
            <PeopleButton members={assignees} onPick={pick('people')} />
          </div>
        )}
      </div>
      {stepsOpen && !small && items.length > 0 && <CardChecklist id={stepsId} task={task} items={items} />}
    </>
  )
})

/** Tick steps without opening the task. */
function CardChecklist({ id, task, items }: { id: string; task: Task; items: ChecklistItem[] }) {
  const update = useUpdateTask()
  return (
    <ul id={id} aria-label="Checklist" className="mt-2 -mb-1.5 border-t border-line pt-1.5">
      {items.map((item, i) => (
        <li key={i}>
          <button
            type="button"
            role="checkbox"
            aria-checked={item.done}
            {...ownPress}
            onClick={(e) => (e.stopPropagation(), update(task.id, { description: toggleChecklistItem(task.description, i) }))}
            className="flex min-h-8 w-full items-start gap-2 rounded-lg px-1 py-1.5 text-left text-[13px] leading-snug hover:bg-surface-2 pointer-coarse:min-h-11 pointer-coarse:items-center"
          >
            <span aria-hidden className={cn('inline-flex size-4 shrink-0 items-center justify-center rounded-[5px] border-[1.5px] text-white', item.done ? 'border-accent bg-accent' : 'border-ink-3')}>
              {item.done && <Check className="size-2.5" strokeWidth={3.5} />}
            </span>
            <span className={cn('min-w-0 break-words', item.done && 'text-ink-3 line-through decoration-ink-3/40')}><Marked text={item.text} /></span>
          </button>
        </li>
      ))}
    </ul>
  )
}

export function WaitingMark({ task, on, onPick }: { task: Task; on: Task[]; /** Makes it a button that lists what it waits on. */ onPick?: (at: Point) => void }) {
  const late = dueBefore(task, on)
  const text = late ? 'Due too early' : 'Waiting'
  const title = late ? `Due before ${late.title}, which it waits on` : `Waiting on ${on.map((t) => t.title).join(', ')}`
  const look = cn('inline-flex h-[22px] items-center gap-1 rounded-md px-1.5 text-[12px] font-medium', late ? 'bg-danger-soft text-danger' : 'bg-surface-2 text-ink-2')
  const inside = <><Hourglass className="size-3" aria-hidden />{text}</>
  if (!onPick) return <span title={title} className={look}>{inside}</span>
  return (
    <PartButton part="waiting" label={`${text}. Show what it waits on`} title={title} onPick={onPick} className={cn(look, 'pointer-coarse:after:-inset-y-3')}>
      {inside}
    </PartButton>
  )
}

export function StuckMark({ days }: { days?: number }) {
  if (days === undefined) return null
  return (
    <span title={`${days} days in this column`} className="inline-flex h-[22px] items-center gap-1 rounded-md bg-surface-2 px-1.5 text-[12px] font-medium text-ink-2 tabular">
      <Clock className="size-3" aria-hidden />
      {stuckLabel(days)}
    </span>
  )
}

export function EstimateMark({ minutes, spent }: { minutes?: number; spent?: number }) {
  if (!minutes && !spent) return null
  const estimate = minutes ? formatEstimate(minutes) : ''
  const logged = spent ? formatEstimate(spent) : ''
  const label = logged ? `${logged} spent${estimate ? ' of ' + estimate : ''}` : `Takes ${estimate}`
  return (
    <span className="relative inline-flex items-center gap-1 text-[12px] whitespace-nowrap text-ink-3 tabular" title={label}>
      <Timer className="size-3.5" aria-hidden />
      <span className="sr-only">{label}</span>
      <span aria-hidden>{estimate ? <>{logged && <><span className={cn(spent && minutes && spent > minutes && 'text-danger')}>{logged}</span> / </>}{estimate}</> : `${logged} spent`}</span>
    </span>
  )
}

export function RepeatMark({ repeat }: { repeat: Repeat }) {
  const text = `Repeats ${repeatLabel(repeat).toLowerCase()}`
  return (
    <span role="img" aria-label={text} title={text} className="inline-flex text-ink-3">
      <RepeatIcon className="size-3.5" />
    </span>
  )
}

export function ChecklistCount({ items }: { items: ChecklistItem[] }) {
  const done = items.filter((i) => i.done).length
  return (
    <span
      className={cn('inline-flex items-center gap-1 text-[12px] tabular', done === items.length ? 'text-success' : 'text-ink-3')}
      title={`${done} of ${items.length} checklist items done`}
    >
      <ListChecks className="size-3.5" aria-hidden />
      {done}/{items.length}
    </span>
  )
}

const cardChrome = (small?: boolean) => cn('block w-full shrink-0 rounded-xl bg-surface text-left shadow-card', small ? 'px-3 py-2' : 'p-3')

export function SortableTaskCard({ task, onOpen, onMenu, onTick, ...lookups }: CardBodyProps & { onOpen: (id: string) => void; onMenu: OpenTaskMenu; onTick: (id: string) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { type: 'task', status: task.status },
    // Not role="button": the card contains a real button (mark as done).
    attributes: { role: 'group', roleDescription: 'task card' },
  })

  return (
    <div
      ref={setNodeRef}
      data-task={task.id}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      {...attributes}
      {...listeners}
      onClick={(e) => (e.ctrlKey || e.metaKey ? onTick(task.id) : onOpen(task.id))}
      onKeyDown={(e) => {
        listeners?.onKeyDown?.(e)
        if (e.key === 'Enter' && !isDragging && !e.defaultPrevented) onOpen(task.id)
        // While it's held, arrow keys never go to another card, even before dnd-kit starts listening for them.
        if (isDragging && isArrowKey(e.key)) e.preventDefault()
      }}
      aria-label={`${task.title}. Press Enter to open, M to change, X to select, Space to pick up and move.`}
      className={cn(
        cardChrome(lookups.small),
        'cursor-grab touch-manipulation transition-shadow select-none hover:shadow-card-hover active:cursor-grabbing',
        isDragging && 'opacity-40 shadow-none outline-1 outline-dashed outline-accent',
      )}
    >
      <TaskCardBody task={task} {...lookups} onMenu={onMenu} />
    </div>
  )
}

/** A card on a board with rows. The mouse or a finger can drag it to another box; the keyboard uses its menu. */
export function RowTaskCard({ task, row, from, onOpen, onMenu, onTick, ...lookups }: CardBodyProps & { row: string; from: string; onOpen: (id: string) => void; onMenu: OpenTaskMenu; onTick: (id: string) => void }) {
  const { listeners, setNodeRef, isDragging } = useDraggable({ id: row, data: { task, from } })
  return (
    <div
      ref={setNodeRef}
      data-task={task.id}
      data-row={row}
      role="group"
      aria-roledescription="task card"
      tabIndex={0}
      {...listeners}
      onClick={(e) => (e.ctrlKey || e.metaKey ? onTick(task.id) : onOpen(task.id))}
      onKeyDown={(e) => e.key === 'Enter' && !e.defaultPrevented && onOpen(task.id)}
      aria-label={`${task.title}. Press Enter to open, M to change, X to select.`}
      className={cn(
        cardChrome(lookups.small),
        'cursor-grab touch-manipulation transition-shadow select-none hover:shadow-card-hover active:cursor-grabbing',
        isDragging && 'opacity-40 shadow-none outline-1 outline-dashed outline-accent',
      )}
    >
      <TaskCardBody task={task} row={row} {...lookups} onMenu={onMenu} />
    </div>
  )
}

/** A card while selecting: the whole of it is one tick box, and it stays where it is. */
export function TickTaskCard({ task, ticked, onTick, ...lookups }: CardLookups & { task: Task; ticked: boolean; onTick: (id: string) => void }) {
  return (
    <div
      data-task={task.id}
      role="checkbox"
      aria-checked={ticked}
      aria-label={task.title}
      tabIndex={0}
      onClick={() => onTick(task.id)}
      onKeyDown={(e) => {
        if (e.key !== ' ' && e.key !== 'Enter') return
        e.preventDefault()
        onTick(task.id)
      }}
      className={cn(cardChrome(lookups.small), 'cursor-pointer select-none', ticked ? 'ring-2 ring-accent' : 'hover:shadow-card-hover')}
    >
      <TaskCardBody task={task} ticked={ticked} {...lookups} />
    </div>
  )
}

/** The card that follows the pointer while dragging: lifted, slightly tilted. */
export function DragPreviewCard({ shrinkTo, ...props }: CardBodyProps & { /** Shrinks towards this point of the card, so what's under it can be read. */ shrinkTo?: string }) {
  return (
    <div
      style={{ transformOrigin: shrinkTo }}
      className={cn(cardChrome(props.small), 'cursor-grabbing shadow-lift rotate-[2deg]', shrinkTo ? 'translate-x-3 translate-y-5 scale-[0.4]' : 'scale-[1.02]')}
    >
      <TaskCardBody {...props} />
    </div>
  )
}
