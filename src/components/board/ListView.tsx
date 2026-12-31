import { DndContext, DragOverlay, MouseSensor, pointerWithin, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type CollisionDetection } from '@dnd-kit/core'
import { getEventCoordinates } from '@dnd-kit/utilities'
import { ChevronDown, ChevronRight, ChevronsDownUp, ChevronsUpDown, ListChecks, MessageSquare, Plus } from 'lucide-react'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useBulkUpdate, useDeleteTasks, useMoveToGroup } from '../../hooks/queries'
import { useRenaming } from '../../hooks/useRenaming'
import { rangeBetween } from '../../lib/bulk'
import { parseDescription } from '../../lib/checklist'
import { cn } from '../../lib/cn'
import { openWorkload } from '../../lib/estimate'
import { GROUPINGS, groupTasks, type Grouping, type TaskGroup } from '../../lib/group'
import { groupPatch } from '../../lib/listDrop'
import type { Point, TaskPart } from '../../lib/menuPlace'
import { SORTS, type Sort } from '../../lib/sort'
import { GROUP_KEY, prefs, SORT_KEY } from '../../lib/storage'
import { STATUSES, type Filters, type Label, type Status, type Task, type TeamMember } from '../../lib/types'
import { RenameTask } from '../task/RenameTask'
import { TouchTaskMenuButton, type OpenTaskMenu } from '../task/TouchTaskMenuButton'
import { PeopleButton } from '../ui/Avatar'
import { Button, IconButton } from '../ui/Button'
import { Choice } from '../ui/Choice'
import { CompleteButton, DueBadge, LabelPill, PriorityButton, StatusIcon } from '../ui/Badges'
import { MatchedLine, Marked } from '../ui/Marked'
import { OpenWorkload } from '../ui/OpenWorkload'
import { SelectionBar } from './SelectionBar'
import { ChecklistCount, EstimateMark, RepeatMark, StuckMark, WaitingMark, type CardLookups } from './TaskCard'

interface ListViewProps extends CardLookups {
  tasks: Task[]
  filters: Filters
  onOpen: (id: string) => void
  onAdd: (status: Status, opener: HTMLButtonElement) => void
  onMenu: OpenTaskMenu
  onToggleDone: (task: Task) => void
  onFocusTasks: (ids: string[]) => void
  onExportTasks?: (tasks: Task[]) => void
}

/** A row being dragged, and the group it came from. */
interface Dragged {
  task: Task
  from: string
}

/** The preview sits just above the pointer, so what's under it can be read. */
const PREVIEW = { left: 24, height: 40, gap: 10 }

/** An undo message can still be up when the next drag starts. */
const ABOVE_MESSAGES = 1_000_000_000

/** Empty groups float over the list while dragging, so they win over what's under them. */
const EMPTY = 'empty:'
const underPointer: CollisionDetection = (args) => {
  const hits = pointerWithin(args)
  const empty = hits.find((hit) => String(hit.id).startsWith(EMPTY))
  return empty ? [empty] : hits
}

/** The same tasks as compact rows, in groups, for scanning a long board. */
export function ListView({ tasks, filters, onOpen, onAdd, onMenu, onToggleDone, onFocusTasks, onExportTasks, members, labels, waiting, stuck }: ListViewProps) {
  const [sort, setSort] = useState<Sort>(() => {
    const saved = prefs.get(SORT_KEY)
    return saved && saved in SORTS ? (saved as Sort) : 'board'
  })
  const [by, setBy] = useState<Grouping>(() => {
    const saved = prefs.get(GROUP_KEY)
    return saved && Object.hasOwn(GROUPINGS, saved) ? (saved as Grouping) : 'status'
  })
  const [collapse, setCollapse] = useState<{ filters: Filters; keys: Set<string> }>(() => ({ filters, keys: new Set() }))
  // A new search should immediately expose all matches, not hide them inside a folded group.
  if (collapse.filters !== filters) setCollapse({ filters, keys: new Set() })
  const collapsed = collapse.filters === filters ? collapse.keys : new Set<string>()
  const groupId = useId()
  const allGroups = groupTasks(tasks, by, sort, { members, labels }, undefined, true)
  const groups = allGroups.filter((g) => g.tasks.length > 0)
  // By person, a bar beside each name shows who has the most to do.
  const workloads = by === 'person' ? groups.map((g) => openWorkload(g.tasks).minutes) : []
  const busiest = workloads.filter(Boolean).length > 1 ? Math.max(...workloads) : 0
  // A task can be in two groups (two people, say), so a row is a group and a task.
  const rows = groups.filter((g) => !collapsed.has(g.key)).flatMap((g) => g.tasks.map((task) => ({ key: `${g.key}:${task.id}`, task })))

  // Ids of ticked tasks, or null when not selecting. Only the ones on screen count,
  // so a filter can never leave you changing tasks you can't see.
  const [ticked, setTicked] = useState<Set<string> | null>(null)
  const lastTicked = useRef<string | null>(null)
  const selectionBoxes = useRef(new Map<string, HTMLInputElement>())
  const listRef = useRef<HTMLDivElement>(null)
  const selectAllRef = useRef<HTMLInputElement>(null)
  const selectButtonRef = useRef<HTMLButtonElement>(null)
  const selecting = ticked !== null
  const shown = [...new Map(rows.map((r) => [r.task.id, r.task])).values()]
  const selected = shown.filter((t) => ticked?.has(t.id))
  const bulkUpdate = useBulkUpdate()
  const deleteTasks = useDeleteTasks()

  const [dragged, setDragged] = useState<Dragged | null>(null)
  const cancelledRow = useRef<string | null>(null)
  /** Where on the row it was picked up. */
  const [grip, setGrip] = useState({ x: 0, y: 0 })
  const moveToGroup = useMoveToGroup()
  // The same feel as the calendar. Without a pointer, the task's menu makes the same changes.
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
  )
  const takes = (key: string) => !!dragged && !!groupPatch(dragged.task, by, dragged.from, key)
  const emptySpots = allGroups.filter((g) => g.tasks.length === 0 && takes(g.key))

  const wasSelecting = useRef(false)
  useEffect(() => {
    // The control just used has gone; hand focus to the one that replaced it.
    if (selecting) selectAllRef.current?.focus()
    else if (wasSelecting.current) selectButtonRef.current?.focus()
    wasSelecting.current = selecting
    if (!selecting) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('[role="dialog"]')) setTicked(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selecting])

  // A range starts in the order the user saw when they last ticked a row.
  useEffect(() => { lastTicked.current = null }, [filters, by, sort])

  const partly = selected.length > 0 && selected.length < shown.length
  useEffect(() => {
    // A half-ticked box can only be set from code.
    if (selectAllRef.current) selectAllRef.current.indeterminate = partly
  }, [partly, selecting])

  const toggleGroup = (key: string) => {
    const next = new Set(collapsed)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    setCollapse({ filters, keys: next })
    lastTicked.current = null
    // Discard newly hidden selections, unless the same task is still visible in another group.
    const visibleIds = new Set(groups.filter((g) => !next.has(g.key)).flatMap((g) => g.tasks.map((t) => t.id)))
    setTicked((cur) => cur === null ? null : new Set([...cur].filter((id) => visibleIds.has(id))))
  }

  const anyFolded = groups.some((group) => collapsed.has(group.key))
  const toggleAllGroups = () => {
    lastTicked.current = null
    if (anyFolded) {
      setCollapse({ filters, keys: new Set() })
    } else {
      setCollapse({ filters, keys: new Set(groups.map((group) => group.key)) })
      // Nothing remains visible, so don't leave hidden tasks selected.
      setTicked((cur) => cur === null ? null : new Set())
    }
  }

  const tickGroup = (tasks: Task[], on: boolean) => {
    lastTicked.current = null
    setTicked((cur) => {
      const next = new Set(cur)
      tasks.forEach((task) => (on ? next.add(task.id) : next.delete(task.id)))
      return next
    })
  }

  const tick = (row: string, id: string, range: boolean) => {
    const on = !ticked?.has(id)
    const between = new Set(range ? rangeBetween(rows.map((r) => r.key), lastTicked.current, row) : [row])
    const ids = rows.filter((r) => between.has(r.key)).map((r) => r.task.id)
    lastTicked.current = row
    setTicked((cur) => {
      const next = new Set(cur)
      ids.forEach((x) => (on ? next.add(x) : next.delete(x)))
      return next
    })
  }

  const focusSelectionRow = (row: string, direction: -1 | 1) => {
    const index = rows.findIndex((r) => r.key === row)
    const next = index >= 0 ? rows[index + direction] : undefined
    const box = next && selectionBoxes.current.get(next.key)
    if (!box) return
    box.focus({ preventScroll: true })
    // A sticky selection bar can cover a row that the browser considers visible.
    const list = listRef.current
    const bar = selectAllRef.current?.closest('[role="group"]')
    if (!list) return
    const bounds = list.getBoundingClientRect()
    const visibleTop = Math.max(bounds.top, bar?.getBoundingClientRect().bottom ?? bounds.top) + 8
    const visibleBottom = bounds.bottom - 8
    const focus = box.getBoundingClientRect()
    if (focus.top < visibleTop) list.scrollTop -= visibleTop - focus.top
    else if (focus.bottom > visibleBottom) list.scrollTop += focus.bottom - visibleBottom
  }

  if (groups.length === 0) {
    return <p className="px-6 py-16 text-center text-[14px] text-ink-3">No tasks to show here yet.</p>
  }

  return (
    <div
      ref={listRef}
      className="scrollbar-thin h-full overflow-y-auto px-4 pb-6 sm:px-6"
      onPointerDownCapture={() => { cancelledRow.current = null }}
      onClickCapture={(event) => {
        // Escape can cancel the drag while the pointer is still held down.
        // Its eventual release may click the row after the sensor stops
        // suppressing clicks. A new press and keyboard clicks are intentional.
        const targetRow = (event.target as Element).closest('[data-row]')?.getAttribute('data-row')
        if (event.detail > 0 && cancelledRow.current !== null && targetRow === cancelledRow.current) {
          cancelledRow.current = null
          event.preventDefault()
          event.stopPropagation()
        }
      }}
    >
      {selecting && (
        <SelectionBar
          selected={selected}
          total={shown.length}
          members={[...members.values()]}
          labels={[...labels.values()]}
          selectAllRef={selectAllRef}
          onSelectAll={(on) => { lastTicked.current = null; setTicked(new Set(on ? shown.map((t) => t.id) : [])) }}
          onChange={(change, done) => bulkUpdate(selected, change, done)}
          onFocus={onFocusTasks}
          onExport={onExportTasks ? () => onExportTasks(selected) : undefined}
          onDelete={() => (deleteTasks(selected), setTicked(null))}
          onClose={() => setTicked(null)}
        />
      )}
      {/* On a phone these get a row of their own, and Select sits beside the first heading. */}
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-x-3 gap-y-1 max-sm:mb-1 sm:float-right">
        <Choice
          name="Group by"
          value={by}
          options={GROUPINGS}
          onChange={(value) => {
            setBy(value)
            prefs.set(GROUP_KEY, value)
            setCollapse({ filters, keys: new Set() })
            lastTicked.current = null
          }}
        />
        {groups.length > 1 && (
          <IconButton label={anyFolded ? 'Expand all groups' : 'Collapse all groups'} onClick={toggleAllGroups}>
            {anyFolded ? <ChevronsUpDown className="size-4" aria-hidden /> : <ChevronsDownUp className="size-4" aria-hidden />}
          </IconButton>
        )}
        <Choice
          name="Sort by"
          value={sort}
          options={SORTS}
          onChange={(value) => {
            setSort(value)
            prefs.set(SORT_KEY, value)
          }}
        />
      </div>
      {!selecting && (
        <Button ref={selectButtonRef} size="sm" variant="ghost" className="float-right mt-0.5 sm:mr-3" onClick={() => ((lastTicked.current = null), setTicked(new Set()))}>
          <ListChecks className="size-4" />
          Select
        </Button>
      )}
      <DndContext
        sensors={sensors}
        collisionDetection={underPointer}
        onDragStart={({ active, activatorEvent }) => {
          const at = getEventCoordinates(activatorEvent)
          const box = (activatorEvent.target as Element).closest('li')?.getBoundingClientRect()
          if (at && box) setGrip({ x: at.x - box.left, y: at.y - box.top })
          setDragged((active.data.current as Dragged | undefined) ?? null)
        }}
        onDragCancel={({ active }) => {
          cancelledRow.current = String(active.id)
          setDragged(null)
        }}
        onDragEnd={({ over }) => {
          setDragged(null)
          const group = over && allGroups.find((g) => g.key === String(over.id).replace(EMPTY, ''))
          const patch = dragged && group && groupPatch(dragged.task, by, dragged.from, group.key)
          if (patch) moveToGroup(dragged.task, patch, group.name)
        }}
      >
      {groups.map((g, i) => {
        const open = !collapsed.has(g.key)
        const listId = `${groupId}-${g.key}`
        const Chevron = open ? ChevronDown : ChevronRight
        const status = by === 'status' ? STATUSES.find((value) => value === g.key) : undefined
        return (
          <GroupSection key={g.key} id={g.key} name={g.name} takes={takes(g.key)} dimmed={!!dragged && dragged.from !== g.key && !takes(g.key)} className={open ? 'mb-5' : 'mb-1.5'}>
            <div className="flex h-9 items-center">
              {open && selecting && by !== 'none' && (
                <GroupSelection
                  name={g.name}
                  count={g.tasks.filter((task) => ticked.has(task.id)).length}
                  total={g.tasks.length}
                  onChange={(on) => tickGroup(g.tasks, on)}
                />
              )}
              <h2 className="flex h-full min-w-0 items-center font-display text-[15px] font-bold">
                <button type="button" aria-expanded={open} aria-controls={listId} onClick={() => toggleGroup(g.key)}
                  className="flex h-full max-w-full min-w-0 items-center gap-2 rounded-md pr-2 text-left hover:bg-surface-2/60">
                  <span className="h-4 w-1.5 shrink-0 -skew-x-[15deg] rounded-[3px]" style={{ backgroundColor: g.color }} aria-hidden />
                  <Chevron className="size-4 shrink-0 text-ink-3" aria-hidden />
                  <span className="min-w-0 truncate">{g.name}</span>
                  <span className="font-sans text-[13px] font-medium text-ink-3 tabular">{g.tasks.length}</span>
                </button>
              </h2>
              {!selecting && status && (
                <IconButton label={`Add task to ${g.name}`} className="ml-1" onClick={(event) => {
                  if (!open) toggleGroup(g.key)
                  onAdd(status, event.currentTarget)
                }}>
                  <Plus className="size-4" aria-hidden />
                </IconButton>
              )}
              <OpenWorkload tasks={g.tasks} className="ml-1 shrink-0" />
              {busiest > 0 && workloads[i] > 0 && (
                <span className="ml-2.5 h-1.5 w-24 min-w-0 rounded-full bg-line" aria-hidden data-workload>
                  <span className="block h-full min-w-1.5 rounded-full" style={{ width: `${(workloads[i] / busiest) * 100}%`, backgroundColor: g.color }} />
                </span>
              )}
            </div>
            <ul id={listId} hidden={!open} className="overflow-hidden rounded-2xl bg-surface shadow-card">
              {open && g.tasks.map((task) => (
                <Row key={task.id} row={`${g.key}:${task.id}`} from={g.key} draggable={by !== 'none'} task={task} onOpen={onOpen} onMenu={onMenu} onToggleDone={onToggleDone} ticked={ticked && ticked.has(task.id)} onTick={tick} onNavigate={focusSelectionRow} onSelectionBox={(row, box) => { if (box) selectionBoxes.current.set(row, box); else selectionBoxes.current.delete(row) }} members={members} labels={labels} waiting={waiting} stuck={stuck} />
              ))}
            </ul>
          </GroupSection>
        )
      })}
        {emptySpots.length > 0 && (
          <div style={{ zIndex: ABOVE_MESSAGES }} className="pointer-events-none fixed inset-x-4 bottom-4 flex flex-wrap justify-center gap-2">
            {emptySpots.map((g) => <EmptySpot key={g.key} group={g} />)}
          </div>
        )}
        <DragOverlay dropAnimation={null} zIndex={ABOVE_MESSAGES}>
          {dragged && (
            <div style={{ height: PREVIEW.height, transform: `translate(${grip.x - PREVIEW.left}px, ${grip.y - PREVIEW.height - PREVIEW.gap}px)` }} className="flex w-fit max-w-72 cursor-grabbing items-center gap-2 rounded-xl bg-surface px-3 text-[14px] font-medium shadow-lift">
              <StatusIcon status={dragged.task.status} size={16} />
              <span className="truncate">{dragged.task.title}</span>
            </div>
          )}
        </DragOverlay>
      </DndContext>
    </div>
  )
}

function GroupSection({ id, name, takes, dimmed, className, children }: { id: string; name: string; takes: boolean; dimmed: boolean; className: string; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id, disabled: !takes })
  return (
    <section ref={setNodeRef} aria-label={name} className={cn('rounded-2xl transition-opacity', className, dimmed && 'opacity-40', isOver && takes && 'bg-accent-soft ring-2 ring-accent')}>
      {children}
    </section>
  )
}

/** A group with no tasks yet, shown only while there's something to drop on it. */
function EmptySpot({ group }: { group: TaskGroup }) {
  const { setNodeRef, isOver } = useDroppable({ id: EMPTY + group.key })
  return (
    <div ref={setNodeRef} data-empty-spot className={cn('flex h-11 items-center gap-2 rounded-xl border-2 border-dashed bg-surface px-4 text-[14px] font-semibold shadow-lift', isOver ? 'border-accent bg-accent-soft' : 'border-line-strong')}>
      <span className="h-4 w-1.5 -skew-x-[15deg] rounded-[3px]" style={{ backgroundColor: group.color }} aria-hidden />
      {group.name}
    </div>
  )
}

function GroupSelection({ name, count, total, onChange }: { name: string; count: number; total: number; onChange: (on: boolean) => void }) {
  return (
    <label className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-md hover:bg-surface-2/60">
      <input
        ref={(box) => { if (box) box.indeterminate = count > 0 && count < total }}
        type="checkbox"
        aria-label={`Select group: ${name}`}
        checked={count === total}
        onChange={(e) => onChange(e.target.checked)}
        className="size-4 accent-[var(--accent)]"
      />
    </label>
  )
}

interface RowProps extends CardLookups {
  /** Its place in the list. Unlike the task's id, no two rows share it. */
  row: string
  /** The group it's in. */
  from: string
  draggable: boolean
  task: Task
  onOpen: (id: string) => void
  onMenu: OpenTaskMenu
  onToggleDone: (t: Task) => void
  /** null when not selecting. */
  ticked: boolean | null
  onTick: (row: string, id: string, range: boolean) => void
  onNavigate: (row: string, direction: -1 | 1) => void
  onSelectionBox: (row: string, box: HTMLInputElement | null) => void
}

function Row({ row, from, draggable, task, onOpen, onMenu, onToggleDone, ticked, onTick, onNavigate, onSelectionBox, members, labels, waiting, stuck }: RowProps) {
  const { items, repeat, estimate, spent } = parseDescription(task.description)
  const done = task.status === 'done'
  const waitsOn = waiting.get(task.id)
  // The ::after covers the row, so all of it is clickable but it's still one real control.
  const titleClass = cn(
    'min-w-0 flex-1 basis-40 text-left text-[14px] font-medium after:absolute after:inset-0',
    done ? 'text-ink-3 line-through decoration-ink-3/40' : 'text-ink',
  )
  const boxId = `select-${row}`
  const renaming = useRenaming(task.id, row)
  const pick = (part: TaskPart) => (ticked === null ? (at: Point) => onMenu(task.id, at, part) : undefined)
  // Only the listeners: dnd-kit's attributes would announce a keyboard drag that isn't here.
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: row, data: { task, from } satisfies Dragged, disabled: !draggable || ticked !== null })
  return (
    <li
      ref={setNodeRef}
      {...listeners}
      // While selecting, the bar at the top makes the changes.
      data-task={ticked === null ? task.id : undefined}
      data-row={row}
      className={cn(
        'relative flex min-h-12 flex-wrap items-center gap-x-3 gap-y-1 border-t border-line px-3.5 py-2 first:border-t-0',
        ticked ? 'bg-accent-soft' : 'hover:bg-surface-2/60',
        isDragging && 'opacity-40',
      )}
    >
      {ticked === null ? (
        <span className="relative z-10 inline-flex">
          <CompleteButton status={task.status} title={task.title} onToggle={() => onToggleDone(task)} />
        </span>
      ) : (
        <input
          id={boxId}
          type="checkbox"
          checked={ticked}
          ref={(box) => onSelectionBox(row, box)}
          aria-keyshortcuts="ArrowUp ArrowDown Shift+Space"
          onChange={(e) => onTick(row, task.id, (e.nativeEvent as MouseEvent).shiftKey === true)}
          onKeyDown={(e) => {
            if (e.ctrlKey || e.metaKey || e.altKey) return
            if (e.shiftKey && e.key === ' ') {
              e.preventDefault()
              if (!e.repeat) onTick(row, task.id, true)
            } else if (!e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
              e.preventDefault()
              onNavigate(row, e.key === 'ArrowUp' ? -1 : 1)
            }
          }}
          className="mx-px size-4 shrink-0 accent-[var(--accent)]"
        />
      )}
      <PriorityButton priority={task.priority} onPick={pick('priority')} />
      {renaming ? (
        <RenameTask task={task} onDone={renaming.onDone} />
      ) : ticked === null ? (
        <button type="button" data-open onClick={() => onOpen(task.id)} className={titleClass}>
          <Marked text={task.title} />
        </button>
      ) : (
        <label htmlFor={boxId} className={cn(titleClass, 'cursor-pointer select-none')}>
          <Marked text={task.title} />
        </label>
      )}
      <span className="flex flex-wrap items-center gap-2">
        {task.label_ids.map((id) => labels.get(id)).filter((l): l is Label => !!l).map((l) => (
          <LabelPill key={l.id} label={l} />
        ))}
        {estimate && <EstimateMark minutes={estimate} spent={spent} />}
        {waitsOn && <WaitingMark task={task} on={waitsOn} onPick={pick('waiting')} />}
        <StuckMark days={stuck.get(task.id)} />
        {repeat && <RepeatMark repeat={repeat} />}
        {items.length > 0 && <ChecklistCount items={items} />}
        {task.comment_count > 0 && (
          <span className="inline-flex items-center gap-1 text-[12px] text-ink-3 tabular">
            <MessageSquare className="size-3.5" aria-label="Comments" /> {task.comment_count}
          </span>
        )}
        {task.due_date && <DueBadge due={task.due_date} status={task.status} onPick={pick('due')} />}
        <PeopleButton members={task.assignee_ids.map((id) => members.get(id)).filter((m): m is TeamMember => !!m)} onPick={pick('people')} />
      </span>
      {ticked === null && <TouchTaskMenuButton task={task} onMenu={onMenu} />}
      <MatchedLine task={task} className="w-full truncate pl-14" />
    </li>
  )
}
