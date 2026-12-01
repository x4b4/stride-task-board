import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { AlignLeft, MessageSquare } from 'lucide-react'
import { memo } from 'react'
import { cn } from '../../lib/cn'
import type { Label, Task, TeamMember } from '../../lib/types'
import { AvatarStack } from '../ui/Avatar'
import { DueBadge, LabelPill, PriorityIcon } from '../ui/Badges'

export interface CardLookups {
  members: Map<string, TeamMember>
  labels: Map<string, Label>
}

interface CardBodyProps extends CardLookups {
  task: Task
}

/** Pure presentational card — reused by the sortable item and the drag overlay. */
export const TaskCardBody = memo(function TaskCardBody({ task, members, labels }: CardBodyProps) {
  const taskLabels = task.label_ids.map((id) => labels.get(id)).filter((l): l is Label => !!l)
  const assignees = task.assignee_ids.map((id) => members.get(id)).filter((m): m is TeamMember => !!m)
  const done = task.status === 'done'

  return (
    <>
      {taskLabels.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1">
          {taskLabels.map((l) => (
            <LabelPill key={l.id} label={l} />
          ))}
        </div>
      )}
      <p className={cn('text-[13.5px] leading-snug font-medium break-words', done ? 'text-ink-2' : 'text-ink')}>
        {task.title}
      </p>
      <div className="mt-2.5 flex min-h-[22px] items-center gap-2">
        <PriorityIcon priority={task.priority} />
        {task.due_date && <DueBadge due={task.due_date} status={task.status} />}
        {task.description && <AlignLeft className="size-3.5 text-ink-3" aria-label="Has description" />}
        {task.comment_count > 0 && (
          <span className="inline-flex items-center gap-1 text-[12px] text-ink-3 tabular" title={`${task.comment_count} comments`}>
            <MessageSquare className="size-3.5" />
            {task.comment_count}
          </span>
        )}
        <div className="ml-auto">
          <AvatarStack members={assignees} size={20} />
        </div>
      </div>
    </>
  )
})

const cardChrome = 'block w-full rounded-[10px] bg-surface p-3 text-left shadow-card'

export function SortableTaskCard({ task, onOpen, ...lookups }: CardBodyProps & { onOpen: (id: string) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { type: 'task', status: task.status },
  })

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      {...attributes}
      {...listeners}
      onClick={() => onOpen(task.id)}
      onKeyDown={(e) => {
        listeners?.onKeyDown?.(e)
        if (e.key === 'Enter' && !isDragging && !e.defaultPrevented) onOpen(task.id)
      }}
      aria-label={`${task.title}. Press Enter to open, Space to pick up and move.`}
      className={cn(
        cardChrome,
        'cursor-grab touch-manipulation transition-shadow hover:shadow-card-hover active:cursor-grabbing',
        isDragging && 'opacity-40 shadow-none outline-1 outline-dashed outline-accent',
      )}
    >
      <TaskCardBody task={task} {...lookups} />
    </div>
  )
}

/** The card that follows the pointer while dragging: lifted, slightly tilted. */
export function DragPreviewCard(props: CardBodyProps) {
  return (
    <div className={cn(cardChrome, 'cursor-grabbing shadow-lift rotate-[2deg] scale-[1.02]')}>
      <TaskCardBody {...props} />
    </div>
  )
}
