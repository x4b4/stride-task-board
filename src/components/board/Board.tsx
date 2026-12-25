import {
  closestCenter,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MeasuringStrategy,
  MouseSensor,
  pointerWithin,
  rectIntersection,
  TouchSensor,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragMoveEvent,
  type DragOverEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import { arrayMove } from '@dnd-kit/sortable'
import { getEventCoordinates } from '@dnd-kit/utilities'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useBulkUpdate, useDeleteTasks } from '../../hooks/queries'
import { STATUS_META } from '../../lib/constants'
import { readColumnLimits, writeColumnLimits } from '../../lib/columnLimits'
import { readFoldedColumns, writeFoldedColumns } from '../../lib/foldedColumns'
import { dropPatch, spotAt, type DropSpot } from '../../lib/dropOn'
import { between } from '../../lib/position'
import { STATUSES, type NewTask, type Status, type Task } from '../../lib/types'
import type { OpenTaskMenu } from '../task/TouchTaskMenuButton'
import { Column } from './Column'
import { SelectionBar } from './SelectionBar'
import { DragPreviewCard, type CardLookups } from './TaskCard'

type ColumnMap = Record<Status, string[]>

/** The card being dragged, and the sidebar row it's over. */
export interface Carried {
  task: Task
  over?: DropSpot
}

/** Finished tasks shown before the rest fold away. */
const DONE_SHOWN = 10

const isStatus = (id: UniqueIdentifier): id is Status => (STATUSES as readonly string[]).includes(String(id))

function groupByStatus(tasks: Task[]): ColumnMap {
  const map: ColumnMap = { todo: [], in_progress: [], in_review: [], done: [] }
  for (const t of [...tasks].sort((a, b) => a.position - b.position)) map[t.status].push(t.id)
  return map
}

function findColumn(cols: ColumnMap, id: UniqueIdentifier): Status | undefined {
  if (isStatus(id)) return id
  return STATUSES.find((s) => cols[s].includes(String(id)))
}

interface BoardProps extends CardLookups {
  workspaceId: string
  /** Tasks after search/filters — what's rendered. */
  tasks: Task[]
  /** Unfiltered tasks — used for counts. */
  allTasks: Task[]
  filtered: boolean
  onOpen: (id: string) => void
  onMenu: OpenTaskMenu
  onMove: (id: string, status: Status, position: number) => void
  /** The card in hand changed, or reached or left a sidebar row. */
  onCarry: (carried: Carried | null) => void
  onDropOn: (task: Task, spot: DropSpot) => void
  onQuickAdd: (task: NewTask) => void
  onOpenCreate: (status: Status) => void
  onPasteList: (status: Status, text: string) => void
  onToggleDone: (task: Task) => void
  /** Ids of ticked tasks, or null when not selecting. */
  ticked: Set<string> | null
  onTick: (id: string) => void
  onTickedChange: (ticked: Set<string> | null) => void
  onFocusTasks: (ids: string[]) => void
  onExportTasks?: (tasks: Task[]) => void
}

export function Board({ workspaceId, tasks, allTasks, filtered, onOpen, onMenu, onMove, onCarry, onDropOn, onQuickAdd, onOpenCreate, onPasteList, onToggleDone, ticked, onTick, onTickedChange, onFocusTasks, onExportTasks, members, labels, waiting, stuck, small }: BoardProps) {
  const baseColumns = useMemo(() => groupByStatus(tasks), [tasks])
  // While dragging we render from a local copy so cards can hop between
  // columns instantly; on drop it's discarded in favour of the (already
  // optimistically updated) query cache.
  const [dragColumns, setDragColumns] = useState<ColumnMap | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const columns = dragColumns ?? baseColumns
  // Read by collision detection, which runs outside React's render cycle.
  const columnsRef = useRef(columns)
  useLayoutEffect(() => {
    columnsRef.current = columns
  }, [columns])

  // Done only ever grows, so it starts folded. Searching shows every match.
  const [doneShown, setDoneShown] = useState(DONE_SHOWN)
  const doneCount = columns.done.length
  const heldAt = columns.done.indexOf(activeId ?? '')
  // A card carried in from another column is extra, so the last one stays put as a place to drop under.
  const carriedIn = heldAt >= 0 && !baseColumns.done.includes(activeId!)
  const visibleDone = filtered ? doneCount : Math.min(doneCount, Math.max(doneShown + (carriedIn ? 1 : 0), heldAt + 1))
  const visibleDoneRef = useRef(visibleDone)
  useLayoutEffect(() => {
    visibleDoneRef.current = visibleDone
  }, [visibleDone])

  // Where the pointer is on screen while it holds a card. The keyboard has no pointer.
  const pointer = useRef<{ x: number; y: number } | null>(null)
  const [spot, setSpot] = useState<DropSpot>()
  /** Where on the card it was picked up. */
  const [grip, setGrip] = useState('50% 50%')
  const spotFor = (task: Task | undefined) => {
    const at = pointer.current ? spotAt(pointer.current) : undefined
    return task && dropPatch(task, at) ? at : undefined
  }

  const [limits, setLimits] = useState(() => readColumnLimits(workspaceId))
  const changeLimit = (status: Status, limit?: number) => {
    const next = { ...limits, [status]: limit }
    writeColumnLimits(workspaceId, next)
    setLimits(next)
  }

  const [foldedColumns, setFoldedColumns] = useState(() => readFoldedColumns(workspaceId))
  // Searching and filtering open every column, so no match is out of sight.
  const isFolded = (status: Status) => !filtered && foldedColumns.includes(status)
  const toggleColumn = (status: Status) => {
    const next = foldedColumns.includes(status) ? foldedColumns.filter((s) => s !== status) : [...foldedColumns, status]
    writeFoldedColumns(workspaceId, next)
    setFoldedColumns(next)
  }

  const taskById = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks])
  const totals = useMemo(() => {
    const counts: Record<Status, number> = { todo: 0, in_progress: 0, in_review: 0, done: 0 }
    for (const t of allTasks) counts[t.status]++
    return counts
  }, [allTasks])

  // The folded column the arrow keys last went to. A card is wider than the strip, so overlap would pick its neighbor.
  const aimedAt = useRef<Status | null>(null)

  /**
   * Arrow keys while a card is picked up: left/right goes to the next column,
   * up/down to the next place in this one. dnd-kit's own helper picks whatever is
   * geometrically nearest, which made "down" jump to another column.
   */
  const keyboardCoordinates: KeyboardCoordinateGetter = useCallback((event, { context }) => {
    const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.code]
    const { active, over, droppableRects } = context
    if (!step || !active) return
    event.preventDefault()
    const cols = columnsRef.current
    const here = over?.id ?? active.id
    const column = findColumn(cols, here) ?? findColumn(cols, active.id)
    if (!column) return
    const index = Math.max(0, cols[column].indexOf(String(here)))

    let target: UniqueIdentifier | undefined
    let strip: Status | null = null
    if (event.code === 'ArrowLeft' || event.code === 'ArrowRight') {
      const next = STATUSES[STATUSES.indexOf(column) + step]
      const length = next === 'done' ? visibleDoneRef.current : next && cols[next].length
      if (next) target = cols[next][Math.min(index, length - 1)] ?? next
      // A folded column has no cards on screen to aim for.
      if (next && target && !droppableRects.has(target)) target = strip = next
    } else {
      target = cols[column][index + step]
    }
    const rect = target !== undefined ? droppableRects.get(target) : undefined
    if (rect) aimedAt.current = strip
    return rect && { x: rect.left, y: rect.top }
  }, [])

  const sensors = useSensors(
    // A few px of movement before a drag starts, so plain clicks still open the card.
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    // MouseSensor, not PointerSensor: that one also reacts to touch and would fight scrolling.
    // On touch, press-and-hold so the board can still be scrolled with a swipe.
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: keyboardCoordinates,
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Enter'] },
    }),
  )

  /**
   * Pick the column under the pointer first, then the closest card inside it.
   * Avoids the classic multi-container jitter where a card near a column edge
   * flips between two lists.
   */
  const collisionDetection: CollisionDetection = useCallback((args) => {
    pointer.current = args.pointerCoordinates
    if (pointer.current && spotAt(pointer.current)) return []
    if (!pointer.current && aimedAt.current) return [{ id: aimedAt.current }]
    const cols = columnsRef.current
    const hits = pointerWithin(args)
    const pool = hits.length > 0 ? hits : rectIntersection(args)
    const first = pool[0]
    if (!first) return []
    const column = findColumn(cols, first.id)
    if (!column) return pool
    const ids = cols[column]
    if (ids.length === 0) return [{ id: column }]
    const candidates = args.droppableContainers.filter((c) => ids.includes(String(c.id)))
    const closest = closestCenter({ ...args, droppableContainers: candidates })
    return closest.length > 0 ? closest : [{ id: column }]
  }, [])

  const onDragStart = ({ active, activatorEvent }: DragStartEvent) => {
    const at = getEventCoordinates(activatorEvent)
    const card = document.querySelector(`[data-task="${CSS.escape(String(active.id))}"]`)?.getBoundingClientRect()
    if (at && card) setGrip(`${at.x - card.left}px ${at.y - card.top}px`)
    aimedAt.current = null
    setActiveId(String(active.id))
    setDragColumns(baseColumns)
    const task = taskById.get(String(active.id))
    if (task) onCarry({ task })
  }

  const onDragMove = ({ active }: DragMoveEvent) => {
    const task = taskById.get(String(active.id))
    const next = spotFor(task)
    if (!task || next === spot) return
    setSpot(next)
    onCarry({ task, over: next })
  }

  const letGo = () => {
    setActiveId(null)
    setDragColumns(null)
    setSpot(undefined)
    onCarry(null)
  }

  const onDragOver = ({ active, over }: DragOverEvent) => {
    // Over the sidebar the card isn't moving anywhere, so it goes back to its place.
    if (!over) return setDragColumns((prev) => prev && baseColumns)
    setDragColumns((prev) => {
      if (!prev) return prev
      const from = findColumn(prev, active.id)
      const to = findColumn(prev, over.id)
      if (!from || !to || from === to) return prev

      const id = String(active.id)
      const target = prev[to]
      const overIndex = target.indexOf(String(over.id))
      // A folded column shows no places to choose from, so the card goes on top.
      let index = isFolded(to) ? 0 : target.length
      if (overIndex >= 0) {
        const activeRect = active.rect.current.translated
        const below = activeRect ? activeRect.top > over.rect.top + over.rect.height / 2 : false
        index = overIndex + (below ? 1 : 0)
      }
      return {
        ...prev,
        [from]: prev[from].filter((x) => x !== id),
        [to]: [...target.slice(0, index), id, ...target.slice(index)],
      }
    })
  }

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const cols = dragColumns
    const id = String(active.id)
    const held = taskById.get(id)
    const target = spotFor(held)
    letGo()
    if (held && target) return onDropOn(held, target)
    if (!over || !cols) return

    const to = findColumn(cols, over.id)
    if (!to) return
    let ids = cols[to]
    const from = ids.indexOf(id)
    const overIndex = ids.indexOf(String(over.id))
    if (from >= 0 && overIndex >= 0 && from !== overIndex) ids = arrayMove(ids, from, overIndex)

    const index = ids.indexOf(id)
    const task = taskById.get(id)
    if (!task || index < 0) return

    const before = ids[index - 1] ? taskById.get(ids[index - 1])?.position : undefined
    const after = ids[index + 1] ? taskById.get(ids[index + 1])?.position : undefined
    const position = between(before, after)
    // Dropped under the last one shown: keep it in sight.
    if (to === 'done') setDoneShown((shown) => Math.max(shown, index + 1))

    const original = baseColumns[task.status]
    const unchanged = task.status === to && original.indexOf(id) === index
    if (unchanged) return
    onMove(id, to, position)
  }

  /** For screen readers: "To Do, position 2 of 3". */
  const place = (id: UniqueIdentifier) => {
    const column = findColumn(columnsRef.current, id)
    if (!column) return 'the board'
    const ids = columnsRef.current[column]
    const index = ids.indexOf(String(id))
    return index < 0 ? STATUS_META[column].label : `${STATUS_META[column].label}, position ${index + 1} of ${ids.length}`
  }

  // Only cards on screen count, so a filter or a fold can never leave you changing tasks you can't see.
  const onScreen = STATUSES.filter((s) => !isFolded(s)).flatMap((s) => (s === 'done' ? columns[s].slice(0, visibleDone) : columns[s])).map((id) => taskById.get(id)).filter((t): t is Task => !!t)
  const selected = onScreen.filter((t) => ticked?.has(t.id))
  const bulkUpdate = useBulkUpdate()
  const deleteTasks = useDeleteTasks()
  const selectAllRef = useRef<HTMLInputElement>(null)
  const partly = selected.length > 0 && selected.length < onScreen.length
  useEffect(() => {
    // A half-ticked box can only be set from code.
    if (selectAllRef.current) selectAllRef.current.indeterminate = partly
  }, [partly, ticked])

  const activeTask = activeId ? taskById.get(activeId) : undefined

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      onDragStart={onDragStart}
      onDragMove={onDragMove}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={letGo}
      accessibility={{
        announcements: {
          onDragStart: ({ active }) => `Picked up ${taskById.get(String(active.id))?.title ?? 'task'}.`,
          onDragOver: ({ over }) => (over ? `${place(over.id)}.` : ''),
          onDragEnd: ({ over }) => (over ? `Dropped in ${place(over.id)}.` : 'Dropped.'),
          onDragCancel: () => 'Move cancelled.',
        },
      }}
    >
      <div className="flex h-full flex-col">
        {ticked && (
          <div className="shrink-0 px-4 sm:px-6">
            <SelectionBar
              selected={selected}
              total={onScreen.length}
              members={[...members.values()]}
              labels={[...labels.values()]}
              selectAllRef={selectAllRef}
              onSelectAll={(on) => onTickedChange(new Set(on ? onScreen.map((t) => t.id) : []))}
              onChange={(change, done) => bulkUpdate(selected, change, done)}
              onFocus={onFocusTasks}
              onExport={onExportTasks ? () => onExportTasks(selected) : undefined}
              onDelete={() => (deleteTasks(selected), onTickedChange(null))}
              onClose={() => onTickedChange(null)}
            />
          </div>
        )}
        <div className="scrollbar-thin flex min-h-0 flex-1 snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-4 sm:snap-none sm:gap-4 sm:px-6 sm:pb-6">
          {STATUSES.map((status) => (
            <Column
              key={status}
              status={status}
              tasks={columns[status].map((id) => taskById.get(id)).filter((t): t is Task => !!t)}
              shown={status === 'done' ? visibleDone : undefined}
              onFold={status === 'done' && !filtered && doneCount > DONE_SHOWN ? (fold) => setDoneShown(fold ? DONE_SHOWN : Infinity) : undefined}
              folded={isFolded(status)}
              onToggleColumn={filtered ? undefined : () => toggleColumn(status)}
              totalInColumn={totals[status]}
              filtered={filtered}
              isDragging={activeId !== null}
              limit={limits[status]}
              onLimitChange={status === 'done' ? undefined : (limit) => changeLimit(status, limit)}
              onSort={(sortBy, done) => bulkUpdate(allTasks.filter((t) => t.status === status), { sortBy }, done)}
              onOpen={onOpen}
              onMenu={onMenu}
              onQuickAdd={onQuickAdd}
              onOpenCreate={onOpenCreate}
              onPasteList={onPasteList}
              onToggleDone={onToggleDone}
              ticked={ticked}
              onTick={onTick}
              members={members}
              waiting={waiting}
              stuck={stuck}
              labels={labels}
              small={small}
            />
          ))}
        </div>
      </div>
      <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' }}>
        {activeTask && <DragPreviewCard shrinkTo={spot && grip} task={activeTask} members={members} labels={labels} waiting={waiting} stuck={stuck} small={small} />}
      </DragOverlay>
    </DndContext>
  )
}
