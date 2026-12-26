import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { ChevronsLeft, ChevronsRight, Plus } from 'lucide-react'
import { useMemo, useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react'
import { useTasks } from '../../hooks/queries'
import { STATUS_META } from '../../lib/constants'
import { cn } from '../../lib/cn'
import { formatEstimate, formatHours } from '../../lib/duration'
import { totalEstimate, withEstimate } from '../../lib/estimate'
import { parseQuickAdd, quickAddEstimate, quickAddFields, quickAddRepeat } from '../../lib/quickAdd'
import { withRepeat } from '../../lib/repeat'
import { sameTitles } from '../../lib/sameTask'
import type { Sort } from '../../lib/sort'
import { isList } from '../../lib/taskList'
import type { NewTask, Status, Task } from '../../lib/types'
import { OnBoard } from '../task/OnBoard'
import { QuickAddMatches } from '../task/QuickAddMatches'
import type { OpenTaskMenu } from '../task/TouchTaskMenuButton'
import { StatusIcon } from '../ui/Badges'
import { IconButton } from '../ui/Button'
import { ColumnCount } from './ColumnCount'
import { SortableTaskCard, TickTaskCard, type CardLookups } from './TaskCard'

interface ColumnProps extends CardLookups {
  status: Status
  tasks: Task[]
  /** How many of them to show, from the top. All when left out. */
  shown?: number
  /** Shows the first few or every task. Left out when there's nothing to fold. */
  onFold?: (fold: boolean) => void
  /** Shrinks the whole column to a narrow strip. */
  folded: boolean
  /** Left out while every column has to stay open. */
  onToggleColumn?: () => void
  totalInColumn: number
  filtered: boolean
  isDragging: boolean
  limit?: number
  /** Left out for columns that can't have a limit. */
  onLimitChange?: (limit?: number) => void
  onSort: (sort: Sort, done: string) => void
  onOpen: (id: string) => void
  onMenu: OpenTaskMenu
  onQuickAdd: (task: NewTask) => void
  onOpenCreate: (status: Status) => void
  onPasteList: (status: Status, text: string) => void
  onToggleDone: (task: Task) => void
  /** Ids of ticked tasks, or null when not selecting. */
  ticked: Set<string> | null
  onTick: (id: string) => void
}

export function Column({ status, tasks, shown = tasks.length, onFold, folded, onToggleColumn, totalInColumn, filtered, isDragging, limit, onLimitChange, onSort, onOpen, onMenu, onQuickAdd, onOpenCreate, onPasteList, onToggleDone, ticked, onTick, members, labels, waiting, stuck, small }: ColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id: status, data: { type: 'column' } })
  const meta = STATUS_META[status]
  const [adding, setAdding] = useState(false)
  const list = useRef<HTMLDivElement>(null)
  const visible = tasks.slice(0, shown)
  const hidden = tasks.length - visible.length
  const time = totalEstimate(tasks)
  const toggleFold = () => {
    onFold?.(hidden === 0)
    // Carry on from the first task that was hidden, or from the top once folded.
    const next = hidden ? shown : 0
    window.setTimeout(() => list.current?.querySelectorAll<HTMLElement>('[data-task]')[next]?.focus(), 0)
  }

  const section = useRef<HTMLElement>(null)
  const toggleColumn = () => {
    onToggleColumn?.()
    // The button is a new one in the other layout, so the keyboard's place moves along.
    window.setTimeout(() => section.current?.querySelector<HTMLElement>('[data-fold-column]')?.focus(), 0)
  }

  if (folded) {
    const over = limit !== undefined && tasks.length > limit
    return (
      <section ref={section} aria-label={`${meta.label} column`} className="h-full w-12 shrink-0 snap-start">
        <button
          ref={setNodeRef}
          type="button"
          data-fold-column
          aria-expanded={false}
          title={`Open ${meta.label}`}
          onClick={toggleColumn}
          className={cn(
            'group flex size-full flex-col items-center gap-2.5 rounded-2xl pt-4 transition-colors',
            isOver ? 'bg-accent-soft ring-2 ring-accent/40 ring-inset' : 'bg-column hover:bg-surface-2',
          )}
        >
          <span className="h-4 w-1.5 shrink-0 -skew-x-[15deg] rounded-[3px]" style={{ backgroundColor: meta.color }} aria-hidden />
          <span className="font-display text-[15px] font-bold whitespace-nowrap text-ink [writing-mode:vertical-rl]">{meta.label}</span>
          <span className={cn('text-[13px] font-medium tabular', over ? 'text-danger' : 'text-ink-3')}>
            {tasks.length}
            <span className="sr-only"> {tasks.length === 1 ? 'task' : 'tasks'}{over && ', over the limit'}</span>
          </span>
          <ChevronsRight className="mt-auto mb-4 size-4 shrink-0 text-ink-3 group-hover:text-ink" aria-hidden />
        </button>
      </section>
    )
  }

  return (
    <section
      ref={section}
      aria-label={`${meta.label} column`}
      className="flex h-full w-[85vw] max-w-[320px] shrink-0 snap-start flex-col sm:w-auto sm:min-w-[224px] sm:max-w-[360px] sm:flex-1"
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
          <h2 className="-mr-1 font-display text-[15px] font-bold whitespace-nowrap tracking-[-0.005em] text-ink">
            {onToggleColumn ? (
              <button type="button" data-fold-column aria-expanded title={`Fold ${meta.label}`} onClick={toggleColumn} className="group -mx-1.5 flex h-8 items-center gap-0.5 rounded-lg px-1.5 hover:bg-surface">
                {meta.label}
                <ChevronsLeft className="size-3.5 text-ink-3 group-hover:text-ink" aria-hidden />
              </button>
            ) : (
              meta.label
            )}
          </h2>
          {onLimitChange ? (
            <ColumnCount column={meta.label} shown={tasks.length} total={filtered ? totalInColumn : tasks.length} limit={limit} onLimitChange={onLimitChange} onSort={onSort} />
          ) : (
            <span className="px-1.5 text-[13px] font-medium text-ink-3 tabular">
              {filtered && tasks.length !== totalInColumn ? `${tasks.length} of ${totalInColumn}` : tasks.length}
            </span>
          )}
          {time > 0 && (
            // Drops out of sight, whole, when a long name or a limit leaves no room for it.
            <span className="relative -ml-2 flex h-5 min-w-0 flex-1 flex-wrap overflow-hidden text-[12px] leading-5 text-ink-3 tabular">
              <span className="h-5 w-0" />
              <span title={`These tasks take ${formatEstimate(time)}`} className="shrink-0 whitespace-nowrap">
                <span className="sr-only">Takes </span>{formatHours(time)}
              </span>
            </span>
          )}
          <IconButton label={`Add task to ${meta.label}`} className="ml-auto hover:bg-surface" onClick={() => onOpenCreate(status)}>
            <Plus className="size-4" />
          </IconButton>
        </header>

        <div ref={list} className="scrollbar-thin flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-2 pt-0.5 pb-2">
          {/* New tasks land at the top, so that's where they're typed. */}
          {adding && <QuickAdd status={status} members={members} labels={labels} onSubmit={onQuickAdd} onPasteList={onPasteList} onDone={() => setAdding(false)} />}

          <SortableContext items={visible.map((t) => t.id)} strategy={verticalListSortingStrategy}>
            {visible.map((task) =>
              ticked ? (
                <TickTaskCard key={task.id} task={task} ticked={ticked.has(task.id)} onTick={onTick} members={members} labels={labels} waiting={waiting} stuck={stuck} small={small} />
              ) : (
                <SortableTaskCard key={task.id} task={task} onOpen={onOpen} onMenu={onMenu} onTick={onTick} onToggleDone={onToggleDone} members={members} labels={labels} waiting={waiting} stuck={stuck} small={small} />
              ),
            )}
          </SortableContext>

          {onFold && !isDragging && (
            <button
              type="button"
              onClick={toggleFold}
              className="h-9 shrink-0 rounded-xl text-[13px] font-medium text-ink-3 transition-colors hover:bg-surface hover:text-ink"
            >
              {hidden ? `Show ${hidden} more` : 'Show fewer'}
            </button>
          )}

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

interface QuickAddProps extends Pick<CardLookups, 'members' | 'labels'> {
  status: Status
  onSubmit: (task: NewTask) => void
  onPasteList: (status: Status, text: string) => void
  onDone: () => void
}

function QuickAdd({ status, members, labels, onSubmit, onPasteList, onDone }: QuickAddProps) {
  const [value, setValue] = useState('')
  /** Recognized words the user asked to keep in the title. */
  const [keep, setKeep] = useState<string[]>([])
  const { title, matches } = useMemo(
    () => parseQuickAdd(value, { members: [...members.values()], labels: [...labels.values()], keep, done: status === 'done' }),
    [value, members, labels, keep, status],
  )
  const { data: board = [] } = useTasks()
  const find = useMemo(() => sameTitles(board), [board])
  const same = find(title, status)
  const submit = () => {
    if (title) onSubmit({ title, status, description: withEstimate(withRepeat(null, quickAddRepeat(matches)), quickAddEstimate(matches)), ...quickAddFields(matches) })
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
  // A pasted list is several tasks, not one long title. It gets its own window to check it in first.
  const onPaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const pasted = e.clipboardData.getData('text')
    if (!isList(pasted)) return
    e.preventDefault()
    const { selectionStart, selectionEnd } = e.currentTarget
    onPasteList(status, value.slice(0, selectionStart) + pasted + value.slice(selectionEnd))
    onDone()
  }
  return (
    <div
      data-quick-add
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
        onPaste={onPaste}
        placeholder="What needs doing?"
        aria-label="New task title"
        aria-describedby="quick-add-hint"
        className="w-full resize-none bg-transparent px-1 text-[14px] font-medium outline-none placeholder:text-ink-3"
      />
      {matches.length > 0 && (
        <div className="mb-1.5">
          <QuickAddMatches matches={matches} label="Added to the task" onKeep={(raw) => setKeep([...keep, raw])} />
        </div>
      )}
      <p role="status" className="px-1 text-[12px]">{same && <OnBoard task={same} />}</p>
      <p id="quick-add-hint" className="px-1 text-[12px] text-ink-3">
        {same ? 'Enter adds another. Esc cancels.' : matches.length > 0 ? 'Enter adds it and starts another. Esc cancels.' : 'Enter adds it. Try ending with “friday” or “every week”, or use #label, @name, !high or ~2h. You can also paste a list.'}
      </p>
    </div>
  )
}
