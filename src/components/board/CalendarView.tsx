import { DndContext, DragOverlay, MouseSensor, pointerWithin, TouchSensor, useDroppable, useSensor, useSensors } from '@dnd-kit/core'
import { addDays, format } from 'date-fns'
import { CalendarCheck, ChevronDown, ChevronLeft, ChevronRight, Download } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useCancelledDragClick } from '../../hooks/useCancelledDragClick'
import { localWeekStart, monthWeeks, parseCalendarDate, shiftMonth, tasksByDay, undatedTasks, weekLabel, weekOf, weekWithin, type CalendarDay, type CalendarSpan } from '../../lib/calendar'
import { cn } from '../../lib/cn'
import { formatDue, todayISO } from '../../lib/dates'
import { formatEstimate } from '../../lib/duration'
import { groupTasks } from '../../lib/group'
import { personDayPatch, type PersonDay } from '../../lib/peopleWeek'
import { DAY_LENGTHS, earliestPlanDate, planStartDate } from '../../lib/planDates'
import { CALENDAR_KEY, prefs } from '../../lib/storage'
import { forCalendar } from '../../lib/taskIcs'
import type { Label, Task, TaskPatch, TeamMember } from '../../lib/types'
import { TouchTaskMenuButton, type OpenTaskMenu } from '../task/TouchTaskMenuButton'
import { Button, IconButton } from '../ui/Button'
import { OpenWorkload } from '../ui/OpenWorkload'
import { Popover } from '../ui/Popover'
import { AddButton } from './CalendarAdd'
import { DraggableTask, TaskButton, TaskChip, type Dragged } from './CalendarTask'
import { PeopleList, PeopleWeek } from './PeopleWeek'

/** Tasks shown in a day before the rest fold into "more". */
const PER_DAY = 3

const SPANS = { month: 'Month', week: 'Week', people: 'People' } as const

/** The drop spot that clears a date. */
const NO_DATE = 'no-date'

interface CalendarViewProps {
  tasks: Task[]
  /** Any day in the month or week on show. */
  date: Date
  onDateChange: (date: Date) => void
  members: Map<string, TeamMember>
  labels: Map<string, Label>
  /** A search or filter is on, so people without a match are left out. */
  filtered: boolean
  showAllDays: boolean
  onShowAllDaysChange: (show: boolean) => void
  /** Task chosen from its menu, revealed and focused once. */
  targetTaskId: string | null
  onTargetShown: () => void
  onMenu: OpenTaskMenu
  onOpen: (id: string) => void
  onReschedule: (task: Task, due: string | null) => void
  /** Changes who has a task, its date or both. */
  onMove: (task: Task, patch: TaskPatch, where: string) => void
  onAdd: (due: string | undefined, person?: string, opener?: HTMLElement) => void
  onShowUndated: () => void
  /** Gives these tasks dates, with at most this many minutes a day for each person. */
  onPlan: (tasks: Task[], perDay: number, startOn?: string) => void
  onExport: () => void
}

/** Tasks by due date: a month or week grid on wide screens, and a list of days on phones. */
export function CalendarView({ tasks, date, onDateChange, members, labels, filtered, showAllDays, onShowAllDaysChange, targetTaskId, onTargetShown, onOpen, onMenu, onReschedule, onMove, onAdd, onShowUndated, onPlan, onExport }: CalendarViewProps) {
  const root = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const monthTrigger = useRef<HTMLButtonElement>(null)
  const [dragged, setDragged] = useState<Dragged | null>(null)
  const [dateRequest, setDateRequest] = useState<{ iso: string; exact?: boolean } | null>(null)
  const handledDate = useRef<typeof dateRequest>(null)
  const [span, setSpan] = useState<CalendarSpan>(() => {
    const saved = prefs.get(CALENDAR_KEY)
    return saved === 'week' || saved === 'people' ? saved : 'month'
  })
  const byWeek = span !== 'month'
  const byPerson = span === 'people'
  const weeks = useMemo(() => {
    const start = localWeekStart(navigator.language)
    return byWeek ? [weekOf(date, start)] : monthWeeks(date, start)
  }, [date, byWeek])
  const title = byWeek ? weekLabel(weeks[0]) : format(date, 'MMMM yyyy')
  const byDay = useMemo(() => tasksByDay(tasks), [tasks])
  const people = byPerson ? groupTasks(tasks, 'person', 'priority', { members, labels }, undefined, !filtered) : []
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
    // A chosen exact day may have no matching row in the phone's compact
    // list. Don't carry that request into a later view change.
    if (target || dateRequest.exact) handledDate.current = dateRequest
    if (!target) return
    target.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
    target.focus({ preventScroll: true })
  }, [dateRequest, date, span])

  const openWeek = (day: CalendarDay) => {
    setSpan('week')
    prefs.set(CALENDAR_KEY, 'week')
    onDateChange(day.date)
    setDateRequest({ iso: day.iso })
  }

  const plan = (perDay: number, startOn?: string) => {
    heading.current?.focus() // the button goes away with the last undated task
    onPlan(undated, perDay, startOn)
  }

  // The same feel as the board: a few px before a mouse drag, press-and-hold on touch.
  // There's no keyboard drag here; the date can be changed in the task itself.
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
  )

  const cancelledDrag = useCancelledDragClick('data-calendar-drag')
  return (
    <div ref={root} className="flex h-full flex-col px-4 pb-4 sm:px-6" {...cancelledDrag.capture}>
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
          {(close) => <MonthChooser month={date} onChoose={(next, exact) => {
            onDateChange(next)
            if (exact) setDateRequest({ iso: format(next, 'yyyy-MM-dd'), exact: true })
            close()
            monthTrigger.current?.focus()
          }} />}
        </Popover>
        <IconButton label={`Previous ${byWeek ? 'week' : 'month'}`} onClick={() => onDateChange(byWeek ? addDays(date, -7) : shiftMonth(date, -1))}>
          <ChevronLeft className="size-4" />
        </IconButton>
        <IconButton label={`Next ${byWeek ? 'week' : 'month'}`} onClick={() => onDateChange(byWeek ? addDays(date, 7) : shiftMonth(date, 1))}>
          <ChevronRight className="size-4" />
        </IconButton>
        <Button size="sm" onClick={() => {
          onDateChange(new Date())
          setDateRequest({ iso: today })
        }}>
          Today
        </Button>
        <div role="group" aria-label="Calendar shows" className="ml-1 flex rounded-lg bg-column p-0.5">
          {(Object.keys(SPANS) as CalendarSpan[]).map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={span === s}
              onClick={() => {
                if (s === span) return
                setSpan(s)
                prefs.set(CALENDAR_KEY, s === 'month' ? null : s)
                if (!byWeek) onDateChange(weekWithin(date, new Date()))
              }}
              className={cn('h-7 rounded-md px-2.5 text-[13px] font-medium pointer-coarse:h-9', span === s ? 'bg-surface text-ink shadow-card' : 'text-ink-2 hover:text-ink')}
            >
              {SPANS[s]}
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
        onDragStart={({ active }) => setDragged(active.data.current as Dragged)}
        onDragCancel={({ active }) => { cancelledDrag.cancel(String(active.id)); setDragged(null) }}
        onDragEnd={({ over }) => {
          setDragged(null)
          if (!dragged || !over) return
          const { task, from } = dragged
          const to = over.data.current as PersonDay | undefined
          if (to?.person) {
            const patch = personDayPatch(task, from, to)
            if (patch) onMove(task, patch, `${people.find((p) => p.key === to.person)!.name}, ${formatDue(to.due)}`)
            return
          }
          const due = over.id === NO_DATE ? null : String(over.id)
          if (due !== task.due_date) onReschedule(task, due)
        }}
      >
        {undated.length > 0 && <NoDateTray tasks={undated} onOpen={onOpen} onShowAll={onShowUndated} onPlan={plan} />}
        <div className="scrollbar-thin hidden min-h-0 flex-1 overflow-auto rounded-2xl bg-surface shadow-card sm:block">
          {byPerson ? (
            <PeopleWeek people={people} week={weeks[0]} title={title} today={today} onOpen={onOpen} onAdd={onAdd} />
          ) : (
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
                      <DayCell key={d.iso} day={d} today={today} tasks={byDay.get(d.iso) ?? []} revealTaskId={targetTaskId} members={byWeek ? members : undefined} onOpen={onOpen} onAdd={(due, opener) => onAdd(due, undefined, opener)} onWeek={byWeek ? undefined : openWeek} />
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <DragOverlay dropAnimation={null}>{dragged && <TaskChip task={dragged.task} className="shadow-lift" />}</DragOverlay>
      </DndContext>

      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto sm:hidden">
        {byPerson && <PeopleList people={people} week={weeks[0]} today={today} onOpen={onOpen} onMenu={onMenu} onAdd={onAdd} />}
        {!byPerson && listed.map((d) => {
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
                <AddButton day={d} onAdd={(due, opener) => onAdd(due, undefined, opener)} />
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
        {!byPerson && listed.length === 0 && <p className="px-6 py-16 text-center text-[14px] text-ink-3">Nothing is due in {format(date, 'MMMM')}.</p>}
      </div>
    </div>
  )
}

/** Choose a month or exact day without stepping through every week in between. */
function MonthChooser({ month, onChoose }: { month: Date; onChoose: (month: Date, exact?: boolean) => void }) {
  const [year, setYear] = useState(month.getFullYear())
  const [day, setDay] = useState(format(month, 'yyyy-MM-dd'))
  const exact = parseCalendarDate(day)
  const invalid = day !== '' && !exact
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
              className={cn('min-h-11 min-w-0 rounded-lg px-1 text-[13px] font-medium hover:bg-surface-2',
                chosen && 'bg-accent-soft text-accent-ink')}>
              {format(next, 'MMMM')}
            </button>
          )
        })}
      </div>
      <form className="mt-2 flex items-center gap-2 border-t border-line pt-2" onSubmit={(e) => {
        e.preventDefault()
        if (exact) onChoose(exact, true)
      }}>
        <input type="date" aria-label="Jump to date" required min="0001-01-01" max="9999-12-31" value={day}
          aria-invalid={invalid || undefined} aria-describedby={invalid ? 'calendar-date-error' : undefined}
          onChange={(e) => setDay(e.target.value)}
          className="h-11 min-w-0 flex-1 rounded-lg bg-surface-2 px-2 text-base text-ink tabular sm:text-[13px]" />
        <Button type="submit" variant="primary" size="sm" className="h-11" disabled={!exact}>Go</Button>
      </form>
      {invalid && <p id="calendar-date-error" className="mt-1 text-[12.5px] text-danger" aria-live="polite">Choose a valid date.</p>}
    </div>
  )
}

/** Tasks still to plan, ready to drag onto a day. Dropping one here takes its date off. */
function NoDateTray({ tasks, onOpen, onShowAll, onPlan }: { tasks: Task[]; onOpen: (id: string) => void; onShowAll: () => void; onPlan: (perDay: number, startOn?: string) => void }) {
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
function PlanButton({ onPlan }: { onPlan: (perDay: number, startOn?: string) => void }) {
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
      {(close) => <PlanOptions onPlan={(minutes, startOn) => { close(); onPlan(minutes, startOn) }} />}
    </Popover>
  )
}

function PlanOptions({ onPlan }: { onPlan: (perDay: number, startOn?: string) => void }) {
  const minimum = earliestPlanDate()
  const [start, setStart] = useState<string | null>(null)
  const value = start ?? minimum
  const valid = !!planStartDate(value)
  const errorId = useId()
  return (
    <div>
      <div role="group" aria-label="Most work per person a day">
        <p className="text-[13px] font-medium text-ink-2" aria-hidden>Most work per person a day</p>
        <div className="mt-2 grid grid-cols-4 gap-1">
          {DAY_LENGTHS.map((m) => (
            <button key={m} type="button" disabled={!valid} onClick={() => valid && onPlan(m, start ?? undefined)}
              className="h-10 rounded-lg bg-surface-2 text-[14px] font-semibold text-ink hover:bg-accent-soft hover:text-accent-ink disabled:opacity-50">
              {formatEstimate(m)}
            </button>
          ))}
        </div>
      </div>
      <label className="mt-3 flex items-center gap-2 text-[13px] font-medium text-ink-2">
        <span className="shrink-0">Start on</span>
        <input type="date" min={minimum} max="9999-12-31" required value={value}
          aria-invalid={!valid || undefined} aria-describedby={!valid ? errorId : undefined} onChange={(event) => setStart(event.target.value)}
          className="h-11 min-w-0 flex-1 rounded-lg bg-surface-2 px-2 text-base text-ink tabular sm:text-[13px]" />
      </label>
      {!valid && <p id={errorId} className="mt-1 text-[12.5px] text-danger" aria-live="polite">Choose {minimum === todayISO() ? 'today' : 'tomorrow'} or later.</p>}
    </div>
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
  onAdd: (due: string, opener: HTMLElement) => void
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
