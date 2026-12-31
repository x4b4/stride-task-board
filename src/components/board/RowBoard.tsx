import { DndContext, DragOverlay, MouseSensor, pointerWithin, TouchSensor, useDroppable, useSensor, useSensors, type CollisionDetection } from '@dnd-kit/core'
import { getEventCoordinates } from '@dnd-kit/utilities'
import { useCancelledDragClick } from '../../hooks/useCancelledDragClick'
import { ChevronDown, ChevronRight, Plus } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { useMoveToGroup } from '../../hooks/queries'
import { boxPatch, ROWS, type Rows } from '../../lib/boardRows'
import { cn } from '../../lib/cn'
import { readColumnLimits } from '../../lib/columnLimits'
import { STATUS_META } from '../../lib/constants'
import { dropPatch, spotAt, type DropSpot } from '../../lib/dropOn'
import { groupTasks } from '../../lib/group'
import { STATUSES, type Status, type Task } from '../../lib/types'
import { IconButton } from '../ui/Button'
import { Choice } from '../ui/Choice'
import { OpenWorkload } from '../ui/OpenWorkload'
import type { BoardProps } from './Board'
import { BoardSelection } from './BoardSelection'
import { DragPreviewCard, RowTaskCard, TickTaskCard } from './TaskCard'

/** Finished tasks shown in each row before the rest fold away. */
const DONE_SHOWN = 3
const COLUMNS = 'grid grid-cols-4 gap-3 sm:gap-4'

interface Dragged {
  task: Task
  /** The row it came from. A task with two people is in both of their rows. */
  from: string
}

type RowBoardProps = Omit<BoardProps, 'onMove' | 'onQuickAdd' | 'onPasteList'> & {
  by: Rows
  /** Without a value, back to the plain board. */
  onByChange: (by?: Rows) => void
}

/** The board split into rows: one per person, priority or label. */
export function RowBoard({ workspaceId, tasks, allTasks, filtered, by, onByChange, onOpen, onMenu, onCarry, onDropOn, onOpenCreate, onToggleDone, ticked, onTick, onTickedChange, onFocusTasks, onExportTasks, ...lookups }: RowBoardProps) {
  // Every row stays, so there's always a place to drop. A search shows only rows with matches.
  const rows = groupTasks(tasks, by, 'board', lookups, undefined, !filtered)
  const [folded, setFolded] = useState<Set<string>>(() => new Set())
  const [allDone, setAllDone] = useState<Set<string>>(() => new Set())
  const isFolded = (key: string) => !filtered && folded.has(key)
  const toggle = (set: Set<string>, key: string) => {
    const next = new Set(set)
    if (!next.delete(key)) next.add(key)
    return next
  }
  const boxTasks = (list: Task[], status: Status) => list.filter((t) => t.status === status)
  const hiddenIn = (key: string, status: Status, count: number) => (status === 'done' && !filtered && !allDone.has(key) ? Math.max(0, count - DONE_SHOWN) : 0)
  const limits = readColumnLimits(workspaceId)

  // Only cards on screen count, so a filter or a fold can never leave you changing tasks you can't see.
  const onScreen = [...new Set(rows.filter((r) => !isFolded(r.key)).flatMap((r) => STATUSES.flatMap((s) => {
    const list = boxTasks(r.tasks, s)
    return list.slice(0, list.length - hiddenIn(r.key, s, list.length))
  })))]

  const moveToGroup = useMoveToGroup()
  const [dragged, setDragged] = useState<Dragged | null>(null)
  const [grip, setGrip] = useState('50% 50%')
  // The sidebar takes cards here too.
  const pointer = useRef<{ x: number; y: number } | null>(null)
  const [spot, setSpot] = useState<DropSpot>()
  const spotFor = (task: Task) => {
    const at = pointer.current ? spotAt(pointer.current) : undefined
    return dropPatch(task, at) ? at : undefined
  }
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
  )
  const [collisionDetection] = useState((): CollisionDetection => (args) => {
    pointer.current = args.pointerCoordinates
    return pointer.current && spotAt(pointer.current) ? [] : pointerWithin(args)
  })
  const cancelledDrag = useCancelledDragClick('data-row')
  const letGo = () => {
    setDragged(null)
    setSpot(undefined)
    onCarry(null)
  }

  return (
    <div className="flex h-full flex-col" {...cancelledDrag.capture}>
      {ticked && <BoardSelection tasks={onScreen} ticked={ticked} members={lookups.members} labels={lookups.labels} onTickedChange={onTickedChange} onFocusTasks={onFocusTasks} onExportTasks={onExportTasks} />}
      <div className="shrink-0 px-4 pb-2 sm:px-6">
        <Choice name="Rows" value={by as Rows | 'none'} options={{ ...ROWS, none: 'None' }} onChange={(value) => onByChange(value === 'none' ? undefined : value)} />
      </div>
      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        onDragStart={({ active, activatorEvent }) => {
          const next = active.data.current as Dragged
          const at = getEventCoordinates(activatorEvent)
          const card = (activatorEvent.target as Element).closest('[data-task]')?.getBoundingClientRect()
          if (at && card) setGrip(`${at.x - card.left}px ${at.y - card.top}px`)
          setDragged(next)
          onCarry({ task: next.task })
        }}
        onDragMove={() => {
          if (!dragged) return
          const next = spotFor(dragged.task)
          if (next === spot) return
          setSpot(next)
          onCarry({ task: dragged.task, over: next })
        }}
        onDragCancel={({ active }) => { cancelledDrag.cancel(String(active.id)); letGo() }}
        onDragEnd={({ over }) => {
          const target = dragged && spotFor(dragged.task)
          letGo()
          if (!dragged) return
          if (target) return onDropOn(dragged.task, target)
          const to = over?.data.current as { row: string; status: Status } | undefined
          const patch = to && boxPatch(dragged.task, by, dragged.from, to, allTasks)
          if (!patch) return
          const name = rows.find((r) => r.key === to.row)?.name
          moveToGroup(dragged.task, patch, patch.status ? `${name}, ${STATUS_META[to.status].label}` : `${name}`)
        }}
      >
        <div className="scrollbar-thin min-h-0 flex-1 overflow-auto">
          <div className="min-w-[992px] px-4 pb-6 sm:px-6">
            <div className={cn(COLUMNS, 'sticky top-0 z-20 bg-canvas pb-2')}>
              {STATUSES.map((status) => {
                const { label, color } = STATUS_META[status]
                const count = boxTasks(tasks, status).length
                const total = boxTasks(allTasks, status).length
                const limit = status === 'done' ? undefined : limits[status]
                const over = limit !== undefined && total > limit
                return (
                  <div key={status} className="flex h-10 items-center gap-2 rounded-xl bg-column pr-1 pl-3.5">
                    <span className="h-4 w-1.5 -skew-x-[15deg] rounded-[3px]" style={{ backgroundColor: color }} aria-hidden />
                    <h2 className="font-display text-[15px] font-bold whitespace-nowrap">{label}</h2>
                    <span title={over ? 'Over the limit' : undefined} className={cn('text-[13px] font-medium tabular', over ? 'text-danger' : 'text-ink-3')}>
                      {count !== total ? `${count} of ${total}` : limit ? `${total} / ${limit}` : total}
                    </span>
                    <IconButton label={`Add task to ${label}`} className="ml-auto hover:bg-surface" onClick={() => onOpenCreate(status)}>
                      <Plus className="size-4" />
                    </IconButton>
                  </div>
                )
              })}
            </div>
            {rows.map((r) => {
              const open = !isFolded(r.key)
              const Chevron = open ? ChevronDown : ChevronRight
              return (
                <section key={r.key} aria-label={r.name} className="mb-3">
                  <div className="sticky left-4 flex h-9 w-fit items-center sm:left-6">
                    <h3 className="font-display text-[14px] font-bold">
                      <button type="button" aria-expanded={open} disabled={filtered} onClick={() => setFolded(toggle(folded, r.key))} className="flex h-8 items-center gap-2 rounded-lg pr-2 enabled:hover:bg-surface-2">
                        <span className="h-4 w-1.5 -skew-x-[15deg] rounded-[3px]" style={{ backgroundColor: r.color }} aria-hidden />
                        <Chevron className="size-4 text-ink-3" aria-hidden />
                        <span className="max-w-60 truncate">{r.name}</span>
                        <span className="font-sans text-[13px] font-medium text-ink-3 tabular">{r.tasks.length}</span>
                      </button>
                    </h3>
                    <OpenWorkload tasks={r.tasks} className="ml-1" />
                  </div>
                  {open && (
                    <div className={COLUMNS}>
                      {STATUSES.map((status) => {
                        const list = boxTasks(r.tasks, status)
                        const hidden = hiddenIn(r.key, status, list.length)
                        return (
                          <Box key={status} row={r.key} status={status} name={`${r.name}, ${STATUS_META[status].label}`} takes={!!dragged && !!boxPatch(dragged.task, by, dragged.from, { row: r.key, status }, allTasks)}>
                            {list.slice(0, list.length - hidden).map((task) =>
                              ticked ? (
                                <TickTaskCard key={task.id} task={task} ticked={ticked.has(task.id)} onTick={onTick} {...lookups} />
                              ) : (
                                <RowTaskCard key={task.id} task={task} row={`${r.key}:${task.id}`} from={r.key} onOpen={onOpen} onMenu={onMenu} onTick={onTick} onToggleDone={onToggleDone} {...lookups} />
                              ),
                            )}
                            {status === 'done' && !filtered && list.length > DONE_SHOWN && (
                              <button type="button" onClick={() => setAllDone(toggle(allDone, r.key))} className="h-8 shrink-0 rounded-xl text-[13px] font-medium text-ink-3 hover:bg-surface hover:text-ink">
                                {hidden ? `Show ${hidden} more` : 'Show fewer'}
                              </button>
                            )}
                          </Box>
                        )
                      })}
                    </div>
                  )}
                </section>
              )
            })}
          </div>
        </div>
        <DragOverlay dropAnimation={null}>
          {dragged && <DragPreviewCard shrinkTo={spot && grip} task={dragged.task} {...lookups} />}
        </DragOverlay>
      </DndContext>
    </div>
  )
}

/** Where a row and a column meet. */
function Box({ row, status, name, takes, children }: { row: string; status: Status; name: string; takes: boolean; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: `${row}:${status}`, data: { row, status }, disabled: !takes })
  return (
    <div ref={setNodeRef} role="group" aria-label={name} className={cn('flex min-h-16 min-w-0 flex-col gap-2 rounded-2xl p-2 transition-colors', isOver && takes ? 'bg-accent-soft ring-2 ring-accent/40 ring-inset' : 'bg-column')}>
      {children}
    </div>
  )
}
