import { useDroppable } from '@dnd-kit/core'
import { format } from 'date-fns'
import { Plus } from 'lucide-react'
import type { CalendarDay } from '../../lib/calendar'
import { cn } from '../../lib/cn'
import type { TaskGroup } from '../../lib/group'
import { FULL_DAY, type PersonDay } from '../../lib/peopleWeek'
import { UNASSIGNED, type Task } from '../../lib/types'
import { TouchTaskMenuButton, type OpenTaskMenu } from '../task/TouchTaskMenuButton'
import { Avatar } from '../ui/Avatar'
import { IconButton } from '../ui/Button'
import { OpenWorkload } from '../ui/OpenWorkload'
import { AddButton } from './CalendarAdd'
import { DraggableTask, TaskButton } from './CalendarTask'

const dueIn = (person: TaskGroup, week: CalendarDay[]) => week.flatMap((d) => person.tasks.filter((t) => t.due_date === d.iso))

function PersonName({ person }: { person: TaskGroup }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      {person.key === UNASSIGNED ? <span className="size-6 shrink-0 rounded-full border border-dashed border-ink-3" aria-hidden /> : <Avatar member={person} size={24} />}
      <span className="min-w-0 truncate" title={person.name}>{person.key === UNASSIGNED ? 'Nobody' : person.name}</span>
    </span>
  )
}

/** One week with a row for each person, to see who has too much on a day and move it. */
export function PeopleWeek({ people, week, title, today, onOpen, onAdd }: { people: TaskGroup[]; week: CalendarDay[]; title: string; today: string; onOpen: (id: string) => void; onAdd: (due: string | undefined, person?: string, opener?: HTMLElement) => void }) {
  return (
    <table className="w-full min-w-[860px] table-fixed border-collapse border-b border-line" aria-label={`Tasks by person, ${title}`}>
      <thead>
        <tr>
          <th scope="col" className="sticky top-0 left-0 z-20 w-36 bg-surface px-3 text-left text-[12.5px] font-semibold text-ink-3"><span className="sr-only">Person</span></th>
          {week.map((d) => (
            <th key={d.iso} scope="col" aria-current={d.iso === today ? 'date' : undefined} className="sticky top-0 z-10 h-10 bg-surface px-2 text-left text-[12.5px] font-semibold text-ink-3">
              <span data-calendar-date={d.iso} tabIndex={-1} className={cn('rounded-md', d.iso === today && 'bg-accent px-1.5 py-0.5 text-white')}>
                {format(d.date, 'EEE d')}
              </span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {people.map((p) => (
          <tr key={p.key}>
            <th scope="row" className="sticky left-0 z-10 border-t border-line bg-surface px-3 py-2 text-left align-top text-[13px] font-semibold">
              <PersonName person={p} />
              <OpenWorkload tasks={dueIn(p, week)} className="mt-1 pl-8" />
            </th>
            {week.map((d) => <PersonDayCell key={d.iso} person={p} day={d} onOpen={onOpen} onAdd={onAdd} />)}
          </tr>
        ))}
        {people.length === 0 && <tr><td colSpan={8} className="border-t border-line px-6 py-16 text-center text-[14px] text-ink-3">No matching tasks.</td></tr>}
      </tbody>
    </table>
  )
}

function PersonDayCell({ person, day, onOpen, onAdd }: { person: TaskGroup; day: CalendarDay; onOpen: (id: string) => void; onAdd: (due: string | undefined, person?: string, opener?: HTMLElement) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: `${person.key}|${day.iso}`, data: { person: person.key, due: day.iso } satisfies PersonDay })
  const tasks = dueIn(person, [day])
  return (
    <td ref={setNodeRef} data-person-day={`${person.name}, ${day.iso}`} className={cn('group/day h-20 border-t border-l border-line p-1 align-top', isOver && 'bg-accent-soft')}>
      <div className="flex h-6 items-center">
        <OpenWorkload tasks={tasks} full={FULL_DAY} className="px-1" />
        <AddButton day={day} person={person.name} onAdd={(due, opener) => onAdd(due, person.key === UNASSIGNED ? undefined : person.key, opener)}
          className="ml-auto size-6 opacity-0 group-hover/day:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100" />
      </div>
      <ul className="space-y-1">
        {tasks.map((t) => <li key={t.id}><DraggableTask task={t} from={person.key} members={NO_FACES} onOpen={onOpen} /></li>)}
      </ul>
    </td>
  )
}

/** Room for whole titles, without repeating the face at the start of the row. */
const NO_FACES = new Map()

/** The same week on a phone: each person, then what they have, by day. */
export function PeopleList({ people, week, today, onOpen, onMenu, onAdd }: { people: TaskGroup[]; week: CalendarDay[]; today: string; onOpen: (id: string) => void; onMenu: OpenTaskMenu; onAdd: (due: string | undefined, person?: string, opener?: HTMLElement) => void }) {
  const busy = people.map((person) => ({ person, days: week.map((day) => ({ day, tasks: dueIn(person, [day]) })).filter((d) => d.tasks.length > 0) }))
  return (
    <>
      {busy.map(({ person, days }) => (
        <section key={person.key} aria-label={person.name} className="mb-5">
          <h3 className="flex min-h-11 items-center gap-2 text-[14px] font-semibold">
            <PersonName person={person} />
            <span className="ml-auto flex shrink-0 items-center gap-1">
              <OpenWorkload tasks={dueIn(person, week)} />
              <IconButton className="size-11 shrink-0" label={person.key === UNASSIGNED ? 'New unassigned task' : `New task for ${person.name}`}
                onClick={(e) => onAdd(undefined, person.key === UNASSIGNED ? undefined : person.key, e.currentTarget)}>
                <Plus className="size-4" />
              </IconButton>
            </span>
          </h3>
          {days.length === 0 && <p className="text-[13px] text-ink-3">Nothing due.</p>}
          {days.map(({ day, tasks }) => (
            <div key={day.iso} className="mb-2">
              <div className="flex min-h-11 items-center gap-1 text-[12.5px] font-medium text-ink-3">
                <span data-calendar-date={day.iso} tabIndex={-1} aria-current={day.iso === today ? 'date' : undefined}
                  className={cn('mr-auto rounded-sm', day.iso === today && 'font-semibold text-accent-ink')}>
                  {format(day.date, 'EEE, MMM d')}{day.iso === today && ' · Today'}
                </span>
                <OpenWorkload tasks={tasks} full={FULL_DAY} />
                <AddButton day={day} person={person.name} className="size-11"
                  onAdd={(due, opener) => onAdd(due, person.key === UNASSIGNED ? undefined : person.key, opener)} />
              </div>
              <ul className="space-y-1.5">
                {tasks.map((t: Task) => (
                  <li key={t.id} data-task={t.id} className="flex items-center gap-1">
                    <TaskButton task={t} onOpen={onOpen} roomy />
                    <TouchTaskMenuButton task={t} onMenu={onMenu} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      ))}
      {people.length === 0 && <p className="px-6 py-16 text-center text-[14px] text-ink-3">No matching tasks.</p>}
    </>
  )
}
