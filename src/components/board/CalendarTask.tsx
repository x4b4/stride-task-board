import { useDraggable } from '@dnd-kit/core'
import { STATUS_META } from '../../lib/constants'
import { cn } from '../../lib/cn'
import { getDueState } from '../../lib/dates'
import type { Task, TeamMember } from '../../lib/types'
import { AvatarStack } from '../ui/Avatar'
import { StatusIcon } from '../ui/Badges'
import { Marked } from '../ui/Marked'

export interface Dragged {
  task: Task
  from?: string
}

/** `from` is the person's row it's in, when the calendar has rows. A task with two people is in both. */
export function DraggableTask({ task, members, from, onOpen }: { task: Task; members?: Map<string, TeamMember>; from?: string; onOpen: (id: string) => void }) {
  // Only the listeners: dnd-kit's attributes would announce a keyboard drag that isn't here.
  const dragId = from ? `${from}:${task.id}` : task.id
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: dragId, data: { task, from } satisfies Dragged })
  return (
    <div ref={setNodeRef} data-calendar-drag={dragId} {...listeners} className={cn(isDragging && 'opacity-40')}>
      <TaskButton task={task} members={members} onOpen={onOpen} />
    </div>
  )
}

export function TaskButton({ task, members, onOpen, roomy }: { task: Task; members?: Map<string, TeamMember>; onOpen: (id: string) => void; roomy?: boolean }) {
  return (
    <button type="button" data-task={roomy ? undefined : task.id} data-open title={task.title} onClick={() => onOpen(task.id)} className="block w-full min-w-0 rounded-md text-left">
      <TaskChip task={task} members={members} roomy={roomy} />
    </button>
  )
}

export function TaskChip({ task, members, roomy, className }: { task: Task; members?: Map<string, TeamMember>; roomy?: boolean; className?: string }) {
  const people = members ? task.assignee_ids.flatMap((id) => members.get(id) ?? []) : []
  const done = task.status === 'done'
  const overdue = !!task.due_date && getDueState(task.due_date, task.status) === 'overdue'
  return (
    <span
      className={cn(
        'flex gap-1.5 rounded-md font-medium',
        roomy ? 'items-center min-h-11 px-3 py-2 text-[14px] shadow-card' : members ? 'flex-wrap items-start p-1.5 text-[12.5px] leading-[18px]' : 'items-center h-6 px-1.5 text-[12px]',
        overdue ? 'bg-danger-soft text-danger' : roomy ? 'bg-surface text-ink' : 'bg-surface-2 text-ink',
        done && 'text-ink-3',
        className,
      )}
    >
      <span className={cn('flex shrink-0 items-center', members && !roomy && 'h-[18px]')}><StatusIcon status={task.status} size={roomy ? 16 : members ? 14 : 12} /></span>
      <span className={cn('min-w-0', roomy ? 'flex-1 break-words' : members ? 'line-clamp-4 flex-1 break-words' : 'truncate', done && 'line-through decoration-ink-3/40')}><Marked text={task.title} /></span>
      <span className="sr-only">
        , {STATUS_META[task.status].label}
        {overdue && ', overdue'}
      </span>
      {roomy && overdue && <span className="ml-auto shrink-0 text-[12px]" aria-hidden>Overdue</span>}
      {people.length > 0 && <span className={cn('flex shrink-0 justify-end', !roomy && 'basis-full')}><AvatarStack members={people} size={roomy ? 20 : 18} /></span>}
    </span>
  )
}
