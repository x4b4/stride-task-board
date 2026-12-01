import {
  closestCenter,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  TouchSensor,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import { arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { STATUS_META } from '../../lib/constants'
import { STATUSES, type Status, type Task } from '../../lib/types'
import { Column } from './Column'
import { DragPreviewCard, type CardLookups } from './TaskCard'

type ColumnMap = Record<Status, string[]>

const isStatus = (id: UniqueIdentifier): id is Status => (STATUSES as readonly string[]).includes(String(id))

/** Spacing between neighbours. Halving gives ~50 consecutive inserts in the same gap before precision matters. */
const GAP = 1024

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
  /** Tasks after search/filters — what's rendered. */
  tasks: Task[]
  /** Unfiltered tasks — used for counts. */
  allTasks: Task[]
  filtered: boolean
  onOpen: (id: string) => void
  onMove: (id: string, status: Status, position: number) => void
  onQuickAdd: (status: Status, title: string) => void
  onOpenCreate: (status: Status) => void
}

export function Board({ tasks, allTasks, filtered, onOpen, onMove, onQuickAdd, onOpenCreate, members, labels }: BoardProps) {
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

  const taskById = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks])
  const totals = useMemo(() => {
    const counts: Record<Status, number> = { todo: 0, in_progress: 0, in_review: 0, done: 0 }
    for (const t of allTasks) counts[t.status]++
    return counts
  }, [allTasks])

  const sensors = useSensors(
    // A few px of movement before a drag starts, so plain clicks still open the card.
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    // On touch, press-and-hold so the board can still be scrolled with a swipe.
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Enter'] },
    }),
  )

  /**
   * Pick the column under the pointer first, then the closest card inside it.
   * Avoids the classic multi-container jitter where a card near a column edge
   * flips between two lists.
   */
  const collisionDetection: CollisionDetection = useCallback((args) => {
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

  const onDragStart = ({ active }: DragStartEvent) => {
    setActiveId(String(active.id))
    setDragColumns(baseColumns)
  }

  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over) return
    setDragColumns((prev) => {
      if (!prev) return prev
      const from = findColumn(prev, active.id)
      const to = findColumn(prev, over.id)
      if (!from || !to || from === to) return prev

      const id = String(active.id)
      const target = prev[to]
      const overIndex = target.indexOf(String(over.id))
      let index = target.length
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
    setActiveId(null)
    setDragColumns(null)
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
    // Fractional indexing: only the moved row is written.
    let position: number
    if (before !== undefined && after !== undefined) position = (before + after) / 2
    else if (before !== undefined) position = before + GAP
    else if (after !== undefined) position = after - GAP
    else position = task.position

    const original = baseColumns[task.status]
    const unchanged = task.status === to && original.indexOf(id) === index
    if (unchanged) return
    onMove(id, to, position)
  }

  const onDragCancel = () => {
    setActiveId(null)
    setDragColumns(null)
  }

  const activeTask = activeId ? taskById.get(activeId) : undefined

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={onDragCancel}
      accessibility={{
        announcements: {
          onDragStart: ({ active }) => `Picked up ${taskById.get(String(active.id))?.title ?? 'task'}.`,
          onDragOver: ({ over }) => (over ? `Over ${STATUS_META[findColumn(columnsRef.current, over.id) ?? 'todo'].label}.` : ''),
          onDragEnd: ({ over }) => (over ? `Dropped in ${STATUS_META[findColumn(columnsRef.current, over.id) ?? 'todo'].label}.` : 'Dropped.'),
          onDragCancel: () => 'Move cancelled.',
        },
      }}
    >
      <div className="scrollbar-thin flex h-full snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-4 sm:snap-none sm:px-6">
        {STATUSES.map((status) => (
          <Column
            key={status}
            status={status}
            tasks={columns[status].map((id) => taskById.get(id)).filter((t): t is Task => !!t)}
            totalInColumn={totals[status]}
            filtered={filtered}
            isDragging={activeId !== null}
            onOpen={onOpen}
            onQuickAdd={onQuickAdd}
            onOpenCreate={onOpenCreate}
            members={members}
            labels={labels}
          />
        ))}
      </div>
      <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' }}>
        {activeTask && <DragPreviewCard task={activeTask} members={members} labels={labels} />}
      </DragOverlay>
    </DndContext>
  )
}
