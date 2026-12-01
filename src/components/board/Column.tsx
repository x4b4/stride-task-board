import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { Plus } from 'lucide-react'
import { useState, type KeyboardEvent } from 'react'
import { STATUS_META } from '../../lib/constants'
import { cn } from '../../lib/cn'
import type { Status, Task } from '../../lib/types'
import { StatusIcon } from '../ui/Badges'
import { IconButton } from '../ui/Button'
import { SortableTaskCard, type CardLookups } from './TaskCard'

interface ColumnProps extends CardLookups {
  status: Status
  tasks: Task[]
  totalInColumn: number
  filtered: boolean
  isDragging: boolean
  onOpen: (id: string) => void
  onQuickAdd: (status: Status, title: string) => void
  onOpenCreate: (status: Status) => void
}

export function Column({ status, tasks, totalInColumn, filtered, isDragging, onOpen, onQuickAdd, onOpenCreate, members, labels }: ColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id: status, data: { type: 'column' } })
  const meta = STATUS_META[status]
  const [adding, setAdding] = useState(false)

  return (
    <section
      aria-label={`${meta.label} column`}
      className="flex h-full w-[85vw] max-w-[320px] shrink-0 snap-start flex-col sm:w-auto sm:min-w-[272px] sm:max-w-[360px] sm:flex-1"
    >
      <header className="group flex h-9 items-center gap-2 px-1.5">
        <StatusIcon status={status} />
        <h2 className="text-[13px] font-semibold text-ink">{meta.label}</h2>
        <span className="text-[12px] font-medium text-ink-3 tabular">
          {filtered && tasks.length !== totalInColumn ? `${tasks.length} / ${totalInColumn}` : tasks.length}
        </span>
        <IconButton label={`Add task to ${meta.label}`} className="ml-auto" onClick={() => onOpenCreate(status)}>
          <Plus className="size-4" />
        </IconButton>
      </header>

      <div
        ref={setNodeRef}
        className={cn(
          'scrollbar-thin flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto rounded-xl p-1.5 pb-3 transition-colors',
          isOver ? 'bg-accent-soft/70 ring-1 ring-accent/30 ring-inset' : 'bg-column',
        )}
      >
        <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
          {tasks.map((task) => (
            <SortableTaskCard key={task.id} task={task} onOpen={onOpen} members={members} labels={labels} />
          ))}
        </SortableContext>

        {tasks.length === 0 && !adding && (
          <EmptyColumn status={status} filtered={filtered && totalInColumn > 0} highlight={isDragging} />
        )}

        {adding ? (
          <QuickAdd
            onSubmit={(title) => onQuickAdd(status, title)}
            onDone={() => setAdding(false)}
          />
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2 text-[13px] text-ink-3 transition-colors hover:bg-surface hover:text-ink-2"
          >
            <Plus className="size-3.5" /> Add task
          </button>
        )}
      </div>
    </section>
  )
}

function EmptyColumn({ status, filtered, highlight }: { status: Status; filtered: boolean; highlight: boolean }) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-[10px] border border-dashed px-4 py-7 text-center transition-colors',
        highlight ? 'border-accent/50 text-accent-ink' : 'border-line-strong text-ink-3',
      )}
    >
      <StatusIcon status={status} size={18} />
      <p className="mt-2 text-[12.5px] font-medium">
        {highlight ? 'Drop here' : filtered ? 'No matching tasks' : 'Nothing here yet'}
      </p>
      {!highlight && !filtered && <p className="mt-0.5 text-[12px] opacity-80">{STATUS_META[status].hint}</p>}
    </div>
  )
}

function QuickAdd({ onSubmit, onDone }: { onSubmit: (title: string) => void; onDone: () => void }) {
  const [value, setValue] = useState('')
  const submit = () => {
    const title = value.trim()
    if (title) onSubmit(title)
    setValue('')
  }
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      submit()
    } else if (e.key === 'Escape') {
      e.stopPropagation()
      onDone()
    }
  }
  return (
    <div className="rounded-[10px] bg-surface p-2 shadow-card ring-1 ring-accent/40">
      <textarea
        autoFocus
        rows={2}
        value={value}
        maxLength={200}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={onKeyDown}
        onBlur={() => {
          submit()
          onDone()
        }}
        placeholder="Task title…"
        className="w-full resize-none bg-transparent px-1 text-[13.5px] font-medium outline-none placeholder:text-ink-3"
      />
      <p className="px-1 text-[11.5px] text-ink-3">Enter to add · Esc to cancel</p>
    </div>
  )
}
