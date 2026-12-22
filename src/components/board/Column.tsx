import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CalendarDays, Plus, X } from 'lucide-react'
import { useMemo, useState, type KeyboardEvent } from 'react'
import { PRIORITY_META, STATUS_META } from '../../lib/constants'
import { cn } from '../../lib/cn'
import { formatDue } from '../../lib/dates'
import { parseQuickAdd, quickAddFields, type QuickAddMatch } from '../../lib/quickAdd'
import type { NewTask, Status, Task } from '../../lib/types'
import { Avatar } from '../ui/Avatar'
import { PriorityIcon, StatusIcon } from '../ui/Badges'
import { IconButton } from '../ui/Button'
import { SortableTaskCard, type CardLookups } from './TaskCard'

interface ColumnProps extends CardLookups {
  status: Status
  tasks: Task[]
  totalInColumn: number
  filtered: boolean
  isDragging: boolean
  onOpen: (id: string) => void
  onQuickAdd: (task: NewTask) => void
  onOpenCreate: (status: Status) => void
  onToggleDone: (task: Task) => void
}

export function Column({ status, tasks, totalInColumn, filtered, isDragging, onOpen, onQuickAdd, onOpenCreate, onToggleDone, members, labels }: ColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id: status, data: { type: 'column' } })
  const meta = STATUS_META[status]
  const [adding, setAdding] = useState(false)

  return (
    <section
      aria-label={`${meta.label} column`}
      className="flex h-full w-[85vw] max-w-[320px] shrink-0 snap-start flex-col sm:w-auto sm:min-w-[250px] sm:max-w-[360px] sm:flex-1"
    >
      <div
        ref={setNodeRef}
        className={cn(
          'flex min-h-0 flex-1 flex-col rounded-2xl transition-colors',
          isOver ? 'bg-accent-soft ring-2 ring-accent/40 ring-inset' : 'bg-column',
        )}
      >
        <header className="flex h-12 shrink-0 items-center gap-2 pr-2 pl-3.5">
          <span className="h-4 w-1.5 -skew-x-[15deg] rounded-[3px]" style={{ backgroundColor: meta.color }} aria-hidden />
          <h2 className="font-display text-[15px] font-bold tracking-[-0.005em] text-ink">{meta.label}</h2>
          <span className="text-[13px] font-medium text-ink-3 tabular">
            {filtered && tasks.length !== totalInColumn ? `${tasks.length} of ${totalInColumn}` : tasks.length}
          </span>
          <IconButton label={`Add task to ${meta.label}`} className="ml-auto hover:bg-surface" onClick={() => onOpenCreate(status)}>
            <Plus className="size-4" />
          </IconButton>
        </header>

        <div className="scrollbar-thin flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-2 pt-0.5 pb-2">
          {/* New tasks land at the top, so that's where they're typed. */}
          {adding && <QuickAdd status={status} members={members} labels={labels} onSubmit={onQuickAdd} onDone={() => setAdding(false)} />}

          <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
            {tasks.map((task) => (
              <SortableTaskCard key={task.id} task={task} onOpen={onOpen} onToggleDone={onToggleDone} members={members} labels={labels} />
            ))}
          </SortableContext>

          {tasks.length === 0 && !adding && (
            <EmptyColumn status={status} filtered={filtered && totalInColumn > 0} highlight={isDragging} />
          )}
        </div>

        {!adding && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="mx-2 mb-2 flex h-9 shrink-0 items-center gap-2 rounded-xl px-3 text-[13px] font-medium text-ink-3 transition-colors hover:bg-surface hover:text-ink"
          >
            <Plus className="size-4" /> Quick add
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
        'flex flex-col items-center justify-center rounded-xl border border-dashed px-4 py-8 text-center transition-colors',
        highlight ? 'border-accent/50 text-accent-ink' : 'border-line-strong text-ink-3',
      )}
    >
      <StatusIcon status={status} size={18} />
      <p className="mt-2 text-[13px] font-medium">
        {highlight ? 'Drop here' : filtered ? 'No matching tasks' : 'Nothing here yet'}
      </p>
      {!highlight && !filtered && <p className="mt-0.5 text-[12.5px]">{STATUS_META[status].hint}</p>}
    </div>
  )
}

interface QuickAddProps extends CardLookups {
  status: Status
  onSubmit: (task: NewTask) => void
  onDone: () => void
}

function QuickAdd({ status, members, labels, onSubmit, onDone }: QuickAddProps) {
  const [value, setValue] = useState('')
  /** Recognized words the user asked to keep in the title. */
  const [keep, setKeep] = useState<string[]>([])
  const { title, matches } = useMemo(
    () => parseQuickAdd(value, { members: [...members.values()], labels: [...labels.values()], keep }),
    [value, members, labels, keep],
  )
  const submit = () => {
    if (title) onSubmit({ title, status, ...quickAddFields(matches) })
    setValue('')
    setKeep([])
  }
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onDone()
    } else if (e.key === 'Enter' && !e.shiftKey && e.target instanceof HTMLTextAreaElement) {
      e.preventDefault()
      submit()
    }
  }
  return (
    <div
      className="shrink-0 rounded-xl bg-surface p-2.5 shadow-card ring-2 ring-accent"
      onKeyDown={onKeyDown}
      onBlur={(e) => {
        // Moving to one of the chips isn't leaving.
        if (e.currentTarget.contains(e.relatedTarget)) return
        submit()
        onDone()
      }}
    >
      <textarea
        autoFocus
        rows={2}
        value={value}
        maxLength={200}
        onChange={(e) => setValue(e.target.value)}
        placeholder="What needs doing?"
        aria-label="New task title"
        aria-describedby="quick-add-hint"
        className="w-full resize-none bg-transparent px-1 text-[14px] font-medium outline-none placeholder:text-ink-3"
      />
      {matches.length > 0 && (
        <ul className="mb-1.5 flex flex-wrap gap-1" aria-label="Added to the task">
          {matches.map((m) => (
            <li key={m.raw} className="max-w-full">
              <button
                type="button"
                // Keep the cursor in the text box, so typing carries on.
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  // Before the chip goes away, or losing focus would add the task.
                  e.currentTarget.closest('div')?.querySelector('textarea')?.focus()
                  setKeep([...keep, m.raw])
                }}
                title={`Keep “${m.raw}” in the title instead`}
                className="inline-flex h-6 max-w-full items-center gap-1.5 rounded-md bg-surface-2 px-1.5 text-[12px] font-medium text-ink-2 hover:text-ink pointer-coarse:h-8"
              >
                <span className="inline-flex shrink-0" aria-hidden>
                  <MatchIcon match={m} />
                </span>
                <span className="truncate">{describe(m)}</span>
                <span className="sr-only">. Keep “{m.raw}” in the title instead</span>
                <X className="size-3 shrink-0" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <p id="quick-add-hint" className="px-1 text-[12px] text-ink-3">
        {matches.length > 0 ? 'Enter adds it and starts another. Esc cancels.' : 'Enter adds it. Try ending with “friday”, or use #label, @name or !high.'}
      </p>
    </div>
  )
}

function describe(match: QuickAddMatch): string {
  switch (match.kind) {
    case 'due':
      return `Due ${formatDue(match.date)}`
    case 'priority':
      return `${PRIORITY_META[match.priority].label} priority`
    case 'label':
      return match.label.name
    case 'member':
      return match.member.name
  }
}

function MatchIcon({ match }: { match: QuickAddMatch }) {
  switch (match.kind) {
    case 'due':
      return <CalendarDays className="size-3" />
    case 'priority':
      return <PriorityIcon priority={match.priority} />
    case 'label':
      return <span className="size-2.5 rounded-[3px]" style={{ backgroundColor: match.label.color }} />
    case 'member':
      return <Avatar member={match.member} size={16} />
  }
}
