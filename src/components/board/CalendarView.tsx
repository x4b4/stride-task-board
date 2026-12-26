import { DndContext, DragOverlay, MouseSensor, pointerWithin, TouchSensor, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core'
import { addDays, format } from 'date-fns'
import { CalendarCheck, ChevronDown, ChevronLeft, ChevronRight, Download, Plus } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { STATUS_META } from '../../lib/constants'
import { localWeekStart, monthWeeks, shiftMonth, tasksByDay, undatedTasks, weekLabel, weekOf, weekWithin, type CalendarDay, type CalendarSpan } from '../../lib/calendar'
import { cn } from '../../lib/cn'
import { getDueState, todayISO } from '../../lib/dates'
import { formatEstimate } from '../../lib/duration'
import { DAY_LENGTHS } from '../../lib/planDates'
import { CALENDAR_KEY, prefs } from '../../lib/storage'
import { forCalendar } from '../../lib/taskIcs'
import type { Task, TeamMember } from '../../lib/types'
import { TouchTaskMenuButton, type OpenTaskMenu } from '../task/TouchTaskMenuButton'
import { AvatarStack } from '../ui/Avatar'
import { StatusIcon } from '../ui/Badges'
import { Button, IconButton } from '../ui/Button'
import { OpenWorkload } from '../ui/OpenWorkload'
import { Marked } from '../ui/Marked'
import { Popover } from '../ui/Popover'

/** Tasks shown in a day before the rest fold into "more". */
const PER_DAY = 3

/** The drop spot that clears a date. */
const NO_DATE = 'no-date'

interface CalendarViewProps {
  tasks: Task[]
  /** Any day in the month or week on show. */
  date: Date
  onDateChange: (date: Date) => void
  members: Map<string, TeamMember>
  showAllDays: boolean
  onShowAllDaysChange: (show: boolean) => void
  /** Task chosen from its menu, revealed and focused once. */
  targetTaskId: string | null
  onTargetShown: () => void
  onMenu: OpenTaskMenu
  onOpen: (id: string) => void
  onReschedule: (task: Task, due: string | null) => void
  onAdd: (due: string) => void
  onShowUndated: () => void
  /** Gives these tasks dates, with at most this many minutes a day for each person. */
  onPlan: (tasks: Task[], perDay: number) => void
  onExport: () => void
}

/** Tasks by due date: a month or week grid on wide screens, and a list of days on phones. */
export function CalendarView({ tasks, date, onDateChange, members, showAllDays, onShowAllDaysChange, targetTaskId, onTargetShown, onOpen, onMenu, onReschedule, onAdd, onShowUndated, onPlan, onExport }: CalendarViewProps) {
  const root = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const monthTrigger = useRef<HTMLButtonElement>(null)
  const [dragged, setDragged] = useState<Task | null>(null)
  const [dateRequest, setDateRequest] = useState<{ iso: string } | null>(null)
  const handledDate = useRef<typeof dateRequest>(null)
  const [span, setSpan] = useState<CalendarSpan>(() => (prefs.get(CALENDAR_KEY) === 'week' ? 'week' : 'month'))
  const byWeek = span === 'week'
  const weeks = useMemo(() => {
    const start = localWeekStart(navigator.language)
    return byWeek ? [weekOf(date, start)] : monthWeeks(date, start)
  }, [date, byWeek])
  const title = byWeek ? weekLabel(weeks[0]) : format(date, 'MMMM yyyy')
  const byDay = useMemo(() => tasksByDay(tasks), [tasks])
  const undated = useMemo(() => undatedTasks(tasks), [tasks])
  const today = todayISO()
  const listed = weeks.flat().filter((d) => d.inMonth && (byWeek || showAllDays || byDay.has(d.iso) || d.iso === today))

  useEffect(() => {
    if (!targetTaskId) return
    const target = [...root.current!.querySelectorAll<HTMLElement>(`[data-task="${CSS.escape(targetTaskId)}"]`)]
      .find((el) => el.getClientRects().length > 0)
    const button = target?.querySelector<HTMLElement>('[data-open]') ?? target
    ;(button ?? heading.current)?.focus()
    onTargetShown()
  }, [targetTaskId, onTargetShown])

  // Find the requested day only after the new month/week grid or list renders.
  useEffect(() => {
    if (!dateRequest || dateRequest === handledDate.current) return
    const target = [...root.current!.querySelectorAll<HTMLElement>(`[data-calendar-date="${dateRequest.iso}"]`)]
      .find((el) => el.getClientRects().length > 0)
    if (!target) return
    handledDate.current = dateRequest
    target.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
    target.focus({ preventScroll: true })
  }, [dateRequest, date, span])

  const openWeek = (day: CalendarDay) => {
    setSpan('week')
    prefs.set(CALENDAR_KEY, 'week')
    onDateChange(day.date)
    setDateRequest({ iso: day.iso })
  }

  const plan = (perDay: number) => {
    heading.current?.focus() // the button goes away with the last undated task
    onPlan(undated, perDay)
  }

  // The same feel as the board: a few px before a mouse drag, press-and-hold on touch.
  // There's no keyboard drag here; the date can be changed in the task itself.
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
  )

  return (
    <div ref={root} className="flex h-full flex-col px-4 pb-4 sm:px-6">
      <div className="flex flex-wrap items-center gap-x-1 gap-y-2 pb-3">
        <Popover
          className="w-64"
          trigger={({ open, toggle }) => (
            <h2 ref={heading} tabIndex={-1} className="mr-2 font-display text-[18px] font-bold" aria-live="polite">
              <button ref={monthTrigger} type="button" title="Choose month" aria-expanded={open} onClick={toggle}
                className="flex min-h-10 items-center gap-1 rounded-lg px-1 hover:bg-surface-2">
                {title}
                <ChevronDown className="size-4 text-ink-3" aria-hidden />
              </button>
            </h2>
          )}
        >
          {(close) => <MonthChooser month={date} onChoose={(next) => {
            onDateChange(next)
            close()
            monthTrigger.current?.focus()
          }} />}
        </Popover>
        <IconButton label={`Previous ${span}`} onClick={() => onDateChange(byWeek ? addDays(date, -7) : shiftMonth(date, -1))}>
          <ChevronLeft className="size-4" />
        </IconButton>
        <IconButton label={`Next ${span}`} onClick={() => onDateChange(byWeek ? addDays(date, 7) : shiftMonth(date, 1))}>
          <ChevronRight className="size-4" />
        </IconButton>
        <Button size="sm" onClick={() => {
          onDateChange(new Date())
          setDateRequest({ iso: today })
        }}>
          Today
        </Button>
        <div role="group" aria-label="Calendar shows" className="ml-1 flex rounded-lg bg-column p-0.5">
          {(['month', 'week'] as const).map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={span === s}
              onClick={() => {
                if (s === span) return
                setSpan(s)
                prefs.set(CALENDAR_KEY, s === 'week' ? s : null)
                if (s === 'week') onDateChange(weekWithin(date, new Date()))
              }}
              className={cn('h-7 rounded-md px-2.5 text-[13px] font-medium pointer-coarse:h-9', span === s ? 'bg-surface text-ink shadow-card' : 'text-ink-2 hover:text-ink')}
            >
              {s === 'month' ? 'Month' : 'Week'}
            </button>
          ))}
        </div>
        <Button size="sm" className="ml-auto" disabled={forCalendar(tasks).length === 0} onClick={onExport} title="Open the file to add these due dates to your own calendar app">
          <Download className="size-4" />
          Export
        </Button>
        {undated.length > 0 && (
          <div className="flex w-full items-center justify-between sm:hidden">
            <button type="button" onClick={onShowUndated} className="h-8 rounded-lg px-2 text-[13px] font-medium text-accent-ink hover:bg-accent-soft">
              {undated.length} without a due date
            </button>
            <PlanButton onPlan={plan} />
          </div>
        )}
      </div>

      {!byWeek && <div className="flex items-center justify-between gap-2 pb-2 sm:hidden">
        <p className="text-[13px] text-ink-3">{showAllDays ? 'Every day this month' : 'Days with tasks'}</p>
        <Button size="sm" variant={showAllDays ? 'secondary' : 'ghost'} onClick={() => onShowAllDaysChange(!showAllDays)} aria-pressed={showAllDays}>
          Show all days
        </Button>
      </div>}

      <DndContext
        sensors={sensors}
        collisionDetection={pointerWithin}
        onDragStart={({ active }) => setDragged(tasks.find((t) => t.id === active.id) ?? null)}
        onDragCancel={() => setDragged(null)}
        onDragEnd={({ over }) => {
          setDragged(null)
          if (!dragged || !over) return
          const due = over.id === NO_DATE ? null : String(over.id)
          if (due !== dragged.due_date) onReschedule(dragged, due)
        }}
      >
        {undated.length > 0 && <NoDateTray tasks={undated} onOpen={onOpen} onShowAll={onShowUndated} onPlan={plan} />}
        <div className="scrollbar-thin hidden min-h-0 flex-1 overflow-auto rounded-2xl bg-surface shadow-card sm:block">
          <table className="h-full w-full table-fixed border-collapse" aria-label={`Tasks due ${byWeek ? '' : 'in '}${title}`}>
            <thead>
              <tr>
                {weeks[0].map((d) => (
                  <th key={d.iso} scope="col" className="h-8 px-2 text-left text-[12.5px] font-semibold text-ink-3">
                    <span aria-hidden>{format(d.date, 'EEE')}</span>
                    <span className="sr-only">{format(d.date, 'EEEE')}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {weeks.map((week) => (
                <tr key={week[0].iso}>
                  {week.map((d) => (
                    <DayCell key={d.iso} day={d} today={today} tasks={byDay.get(d.iso) ?? []} revealTaskId={targetTaskId} members={byWeek ? members : undefined} onOpen={onOpen} onAdd={onAdd} onWeek={byWeek ? undefined : openWeek} />
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <DragOverlay dropAnimation={null}>{dragged && <TaskChip task={dragged} className="shadow-lift" />}</DragOverlay>
      </DndContext>

      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto sm:hidden">
        {listed.map((d) => {
          const due = byDay.get(d.iso) ?? []
          return (
            <section key={d.iso} aria-label={format(d.date, 'EEEE, MMMM d')} className="mb-4">
              <div className={cn('flex items-center justify-between', byWeek ? 'h-9' : 'h-11')}>
                <h3 className={cn('rounded-sm text-[14px] font-semibold', d.iso === today && 'text-accent-ink')}>
                  {byWeek ? <span data-calendar-date={d.iso} tabIndex={-1}>{format(d.date, 'EEE, MMM d')}{d.iso === today && ' · Today'}</span> : (
                    <button type="button" data-calendar-date={d.iso} onClick={() => openWeek(d)}
                      aria-label={`${format(d.date, 'EEE, MMM d')}${d.iso === today ? ' · Today' : ''}, Show week of ${format(d.date, 'MMMM d, yyyy')}`} title="Show week"
                      className="min-h-11 rounded-md px-1 text-left hover:bg-surface-2">
                      {format(d.date, 'EEE, MMM d')}{d.iso === today && ' · Today'}
                    </button>
                  )}
                </h3>
                {byWeek && <OpenWorkload tasks={due} className="ml-auto mr-1" />}
                <AddButton day={d} onAdd={onAdd} />
              </div>
              {due.length > 0 ? (
                <ul className="space-y-1.5">
                  {due.map((t) => (
                    <li key={t.id} data-task={t.id} className="flex items-center gap-1">
                      <TaskButton task={t} members={byWeek ? members : undefined} onOpen={onOpen} roomy />
                      <TouchTaskMenuButton task={t} onMenu={onMenu} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[13px] text-ink-3">{d.iso === today ? 'Nothing due today.' : 'Nothing due.'}</p>
              )}
            </section>
          )
        })}
        {listed.length === 0 && <p className="px-6 py-16 text-center text-[14px] text-ink-3">Nothing is due in {format(date, 'MMMM')}.</p>}
      </div>
    </div>
  )
}

/** Choose a month without stepping through every month in between. */
function MonthChooser({ month, onChoose }: { month: Date; onChoose: (month: Date) => void }) {
  const [year, setYear] = useState(month.getFullYear())
  return (
    <div role="group" aria-label="Choose month" className="p-1">
      <div className="flex items-center justify-between pb-1">
        <IconButton label="Previous year" className="size-11" onClick={() => setYear((y) => y - 1)}>
          <ChevronLeft className="size-4" />
        </IconButton>
        <span className="font-semibold tabular" aria-live="polite">{year}</span>
        <IconButton label="Next year" className="size-11" onClick={() => setYear((y) => y + 1)}>
          <ChevronRight className="size-4" />
        </IconButton>
      </div>
      <div className="grid grid-cols-3 gap-1">
        {Array.from({ length: 12 }, (_, i) => {
          const next = shiftMonth(month, (year - month.getFullYear()) * 12 + i - month.getMonth())
          const chosen = year === month.getFullYear() && i === month.getMonth()
          return (
            <button key={i} type="button" aria-label={format(next, 'MMMM yyyy')} aria-pressed={chosen}
              onClick={() => onChoose(next)}
              className={cn('min-h-11 rounded-lg px-2 text-[13px] font-medium hover:bg-surface-2',
                chosen && 'bg-accent-soft text-accent-ink')}>
              {format(next, 'MMM')}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Tasks still to plan, ready to drag onto a day. Dropping one here takes its date off. */
function NoDateTray({ tasks, onOpen, onShowAll, onPlan }: { tasks: Task[]; onOpen: (id: string) => void; onShowAll: () => void; onPlan: (perDay: number) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: NO_DATE })
  return (
    <section
      ref={setNodeRef}
      aria-label="No due date"
      className={cn('mb-3 hidden items-start gap-3 rounded-xl p-2 shadow-card sm:flex', isOver ? 'bg-accent-soft' : 'bg-surface')}
    >
      <button type="button" onClick={onShowAll} title="Show in the list" className="h-6 shrink-0 rounded-md px-1.5 text-[13px] font-medium text-accent-ink hover:underline">
        {tasks.length} without a due date
      </button>
      <ul className="scrollbar-thin flex max-h-[70px] min-w-0 flex-1 flex-wrap gap-1.5 overflow-y-auto">
        {tasks.map((t) => (
          <li key={t.id} className="max-w-56 min-w-0">
            <DraggableTask task={t} onOpen={onOpen} />
          </li>
        ))}
      </ul>
      <PlanButton onPlan={onPlan} />
    </section>
  )
}

/** Finds dates for the undated tasks it can plan. */
function PlanButton({ onPlan }: { onPlan: (perDay: number) => void }) {
  return (
    <Popover
      align="end"
      className="w-60 p-3"
      trigger={({ open, toggle }) => (
        <Button size="sm" aria-expanded={open} onClick={toggle}>
          <CalendarCheck className="size-4" aria-hidden />
          Plan for me
        </Button>
      )}
    >
      {(close) => (
        <div role="group" aria-label="Most work per person a day">
          <p className="text-[13px] font-medium text-ink-2" aria-hidden>Most work per person a day</p>
          <div className="mt-2 grid grid-cols-4 gap-1">
            {DAY_LENGTHS.map((m) => (
              <button key={m} type="button" onClick={() => (close(), onPlan(m))}
                className="h-10 rounded-lg bg-surface-2 text-[14px] font-semibold text-ink hover:bg-accent-soft hover:text-accent-ink">
                {formatEstimate(m)}
              </button>
            ))}
          </div>
        </div>
      )}
    </Popover>
  )
}

interface DayCellProps {
  day: CalendarDay
  today: string
  tasks: Task[]
  revealTaskId: string | null
  /** Set when a week is on show, which has room for whole titles and who has each task. */
  members?: Map<string, TeamMember>
  onOpen: (id: string) => void
  onAdd: (due: string) => void
  onWeek?: (day: CalendarDay) => void
}

function DayCell({ day, today, tasks, revealTaskId, members, onOpen, onAdd, onWeek }: DayCellProps) {
  const { setNodeRef, isOver } = useDroppable({ id: day.iso })
  const [expanded, setExpanded] = useState(false)
  const reveal = !!revealTaskId && tasks.some((task) => task.id === revealTaskId)
  // Keep the selected day open after focusing its task.
  if (reveal && !expanded) setExpanded(true)
  // Folding away a single task would take as much room as showing it.
  const shown = members || expanded || reveal || tasks.length <= PER_DAY + 1 ? tasks : tasks.slice(0, PER_DAY)
  const isToday = day.iso === today
  return (
    <td
      ref={setNodeRef}
      data-day={day.iso}
      aria-current={isToday ? 'date' : undefined}
      className={cn(
        'group/day h-24 border-t border-l border-line p-1 align-top first:border-l-0',
        !day.inMonth && 'bg-column/60',
        isOver && 'bg-accent-soft',
      )}
    >
      <div className="flex h-7 items-center justify-between">
        {onWeek ? (
          <button type="button" data-calendar-date={day.iso} onClick={() => onWeek(day)}
            aria-label={`${format(day.date, day.date.getDate() === 1 ? 'MMM d' : 'd')}, Show week of ${format(day.date, 'MMMM d, yyyy')}${isToday ? ', Today' : ''}`} title="Show week"
            className={cn('inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-[12.5px] font-medium tabular hover:underline',
              isToday ? 'bg-accent text-white' : day.inMonth ? 'text-ink-2 hover:bg-surface-2' : 'text-ink-3 hover:bg-surface-2')}>
            {format(day.date, day.date.getDate() === 1 ? 'MMM d' : 'd')}
          </button>
        ) : (
          <span
            data-calendar-date={day.iso}
            tabIndex={-1}
            className={cn(
              'inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-[12.5px] font-medium tabular',
              isToday ? 'bg-accent text-white' : day.inMonth ? 'text-ink-2' : 'text-ink-3',
            )}
          >
            <span aria-hidden>{format(day.date, day.date.getDate() === 1 ? 'MMM d' : 'd')}</span>
            <span className="sr-only">{format(day.date, 'MMMM d')}{isToday && ', Today'}</span>
          </span>
        )}
        <AddButton day={day} onAdd={onAdd} className="opacity-0 group-hover/day:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100" />
      </div>
      {members && <OpenWorkload tasks={tasks} className="mb-1 px-1" />}
      {tasks.length > 0 && (
        <ul className={members ? 'space-y-1.5' : 'space-y-1'}>
          {shown.map((t) => (
            <li key={t.id}>
              <DraggableTask task={t} members={members} onOpen={onOpen} />
            </li>
          ))}
        </ul>
      )}
      {!members && (expanded || shown.length < tasks.length) && (
        <button
          type="button"
          aria-expanded={expanded}
          aria-label={expanded ? `Show fewer tasks on ${format(day.date, 'MMMM d')}` : `Show ${tasks.length - shown.length} more on ${format(day.date, 'MMMM d')}`}
          onClick={() => setExpanded(!expanded)}
          className="mt-1 h-6 w-full rounded-md px-1.5 text-left text-[12px] font-medium text-ink-3 hover:bg-surface-2 hover:text-ink"
        >
          {expanded ? 'Show fewer' : `${tasks.length - shown.length} more`}
        </button>
      )}
    </td>
  )
}

function AddButton({ day, onAdd, className }: { day: CalendarDay; onAdd: (due: string) => void; className?: string }) {
  return (
    <IconButton label={`New task due ${format(day.date, 'MMMM d')}`} onClick={() => onAdd(day.iso)} className={cn('size-7', className)}>
      <Plus className="size-3.5" />
    </IconButton>
  )
}

function DraggableTask({ task, members, onOpen }: { task: Task; members?: Map<string, TeamMember>; onOpen: (id: string) => void }) {
  // Only the listeners: dnd-kit's attributes would announce a keyboard drag that isn't here.
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: task.id })
  return (
    <div ref={setNodeRef} {...listeners} className={cn(isDragging && 'opacity-40')}>
      <TaskButton task={task} members={members} onOpen={onOpen} />
    </div>
  )
}

function TaskButton({ task, members, onOpen, roomy }: { task: Task; members?: Map<string, TeamMember>; onOpen: (id: string) => void; roomy?: boolean }) {
  return (
    <button type="button" data-task={roomy ? undefined : task.id} data-open title={task.title} onClick={() => onOpen(task.id)} className="block w-full min-w-0 rounded-md text-left">
      <TaskChip task={task} members={members} roomy={roomy} />
    </button>
  )
}

function TaskChip({ task, members, roomy, className }: { task: Task; members?: Map<string, TeamMember>; roomy?: boolean; className?: string }) {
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
