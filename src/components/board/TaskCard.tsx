import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { AlignLeft, Clock, Hourglass, ListChecks, MessageSquare, Repeat as RepeatIcon } from 'lucide-react'
import { memo, useMemo } from 'react'
import { parseDescription, type ChecklistItem } from '../../lib/checklist'
import { cn } from '../../lib/cn'
import { repeatLabel } from '../../lib/repeat'
import { stuckLabel } from '../../lib/stuck'
import type { Label, Repeat, Task, TeamMember } from '../../lib/types'
import { TouchTaskMenuButton, type OpenTaskMenu } from '../task/TouchTaskMenuButton'
import { AvatarStack } from '../ui/Avatar'
import { CompleteButton, DueBadge, LabelPill, PriorityIcon } from '../ui/Badges'

export interface CardLookups {
  members: Map<string, TeamMember>
  labels: Map<string, Label>
  /** Tasks that can't start yet, with what they wait on. */
  waiting: Map<string, Task[]>
  /** Days each stuck task has sat in its column. */
  stuck: Map<string, number>
}

interface CardBodyProps extends CardLookups {
  task: Task
  onToggleDone?: (task: Task) => void
  onMenu?: OpenTaskMenu
}

/** Pure presentational card — reused by the sortable item and the drag overlay. */
export const TaskCardBody = memo(function TaskCardBody({ task, members, labels, waiting, stuck, onToggleDone, onMenu }: CardBodyProps) {
  const taskLabels = task.label_ids.map((id) => labels.get(id)).filter((l): l is Label => !!l)
  const assignees = task.assignee_ids.map((id) => members.get(id)).filter((m): m is TeamMember => !!m)
  const { prose, items, repeat } = useMemo(() => parseDescription(task.description), [task.description])
  const done = task.status === 'done'
  const waitsOn = waiting.get(task.id)

  return (
    <>
      <div className="flex items-start gap-2.5">
        <span className="mt-px inline-flex">
          <CompleteButton status={task.status} title={task.title} onToggle={() => onToggleDone?.(task)} />
        </span>
        <p className={cn('min-w-0 flex-1 text-[14px] leading-snug font-medium break-words', done ? 'text-ink-3 line-through decoration-ink-3/40' : 'text-ink')}>
          {task.title}
        </p>
        {onMenu && <TouchTaskMenuButton task={task} onMenu={onMenu} />}
      </div>
      {taskLabels.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1">
          {taskLabels.map((l) => (
            <LabelPill key={l.id} label={l} />
          ))}
        </div>
      )}
      {/* Empty when a task has no details, so simple cards stay small. */}
      <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1.5 empty:hidden">
        {/* Normal is the default, so only the exceptions are worth showing. */}
        {task.priority !== 'normal' && <PriorityIcon priority={task.priority} />}
        {task.due_date && <DueBadge due={task.due_date} status={task.status} />}
        {waitsOn && <WaitingMark on={waitsOn} />}
        <StuckMark days={stuck.get(task.id)} />
        {repeat && <RepeatMark repeat={repeat} />}
        {items.length > 0 && <ChecklistCount items={items} />}
        {prose && items.length === 0 && <AlignLeft className="size-3.5 text-ink-3" aria-label="Has description" />}
        {task.comment_count > 0 && (
          <span className="inline-flex items-center gap-1 text-[12px] text-ink-3 tabular" title={`${task.comment_count} ${task.comment_count === 1 ? 'comment' : 'comments'}`}>
            <MessageSquare className="size-3.5" aria-hidden />
            {task.comment_count}
          </span>
        )}
        {assignees.length > 0 && (
          <div className="ml-auto">
            <AvatarStack members={assignees} size={22} />
          </div>
        )}
      </div>
    </>
  )
})

export function WaitingMark({ on }: { on: Task[] }) {
  return (
    <span
      title={`Waiting on ${on.map((t) => t.title).join(', ')}`}
      className="inline-flex h-[22px] items-center gap-1 rounded-md bg-surface-2 px-1.5 text-[12px] font-medium text-ink-2"
    >
      <Hourglass className="size-3" aria-hidden />
      Waiting
    </span>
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

const cardChrome = 'block w-full shrink-0 rounded-xl bg-surface p-3 text-left shadow-card'

export function SortableTaskCard({ task, onOpen, onMenu, ...lookups }: CardBodyProps & { onOpen: (id: string) => void; onMenu: OpenTaskMenu }) {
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
      onClick={() => onOpen(task.id)}
      onKeyDown={(e) => {
        listeners?.onKeyDown?.(e)
        if (e.key === 'Enter' && !isDragging && !e.defaultPrevented) onOpen(task.id)
      }}
      aria-label={`${task.title}. Press Enter to open, M to change, Space to pick up and move.`}
      className={cn(
        cardChrome,
        'cursor-grab touch-manipulation transition-shadow select-none hover:shadow-card-hover active:cursor-grabbing',
        isDragging && 'opacity-40 shadow-none outline-1 outline-dashed outline-accent',
      )}
    >
      <TaskCardBody task={task} {...lookups} onMenu={onMenu} />
    </div>
  )
}

/** The card that follows the pointer while dragging: lifted, slightly tilted. */
export function DragPreviewCard({ shrinkTo, ...props }: CardBodyProps & { /** Shrinks towards this point of the card, so what's under it can be read. */ shrinkTo?: string }) {
  return (
    <div
      style={{ transformOrigin: shrinkTo }}
      className={cn(cardChrome, 'cursor-grabbing shadow-lift rotate-[2deg]', shrinkTo ? 'translate-x-3 translate-y-5 scale-[0.4]' : 'scale-[1.02]')}
    >
      <TaskCardBody {...props} />
    </div>
  )
}
