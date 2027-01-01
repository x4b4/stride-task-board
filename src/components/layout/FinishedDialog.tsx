import { addDays, format } from 'date-fns'
import { Download, X } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { useFinishedSince } from '../../hooks/queries'
import { localWeekStart } from '../../lib/calendar'
import { parseDescription } from '../../lib/checklist'
import { cn } from '../../lib/cn'
import { formatEstimate } from '../../lib/duration'
import { finishedLoggedTime, finishedWeeks, timeLeft, weekStarts, WEEKS, type FinishedEntry } from '../../lib/finishedWeeks'
import type { Task } from '../../lib/types'
import { Button, IconButton } from '../ui/Button'
import { Modal } from '../ui/Overlay'

interface Props {
  tasks: Task[]
  filtered: boolean
  onExport: (start: Date, entries: readonly FinishedEntry[]) => void
  onOpenTask: (id: string) => void
  onClose: () => void
}

/** One bar for each of the last eight weeks. Choosing a bar lists what was finished then. */
export function FinishedDialog({ tasks, filtered, onExport, onOpenTask, onClose }: Props) {
  const [starts] = useState(() => weekStarts(localWeekStart(navigator.language)))
  const [week, setWeek] = useState(WEEKS - 1)
  const list = useRef<HTMLUListElement>(null)
  // A different week is a new list, not a continuation of the last scroll position.
  useLayoutEffect(() => {
    if (list.current) list.current.scrollTop = 0
  }, [week])
  const finished = useFinishedSince(tasks, starts[0])
  const weeks = finishedWeeks(finished.data ?? [], starts)
  const selected = weeks[week]
  const logged = finishedLoggedTime(selected)
  const most = Math.max(1, ...weeks.map((w) => w.length))
  const open = tasks.filter((t) => t.status !== 'done').length
  const left = finished.data ? timeLeft(open, weeks.map((w) => w.length)) : null
  const span = (i: number) => (i === WEEKS - 1 ? 'This week' : `${format(starts[i], 'MMM d')} – ${format(addDays(starts[i], 6), 'MMM d')}`)

  return (
    <Modal onClose={onClose} label="Finished by week" className="max-w-[520px]">
      <div className="p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-[20px] font-bold tracking-[-0.015em]">Finished by week</h2>
          <IconButton label="Close" onClick={onClose}>
            <X className="size-4" />
          </IconButton>
        </div>
        {filtered && <p className="text-[13px] text-ink-2">Matching tasks only</p>}
        {finished.isError ? (
          <div role="alert" className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-surface-2 py-2 pr-2 pl-3 text-[13.5px]">
            Couldn’t load finished tasks.
            <Button size="sm" onClick={() => void finished.refetch()}>
              Try again
            </Button>
          </div>
        ) : (
          <div aria-busy={finished.isPending} className={cn('transition-opacity', finished.isPending && 'opacity-40')}>
            <div role="group" aria-label="Weeks" className="mt-4 flex">
              {weeks.map((done, i) => (
                <button
                  key={starts[i].toISOString()}
                  type="button"
                  aria-pressed={week === i}
                  onClick={() => setWeek(i)}
                  className="group min-w-0 flex-1 rounded-lg pt-1 pb-1.5 text-[11px] text-ink-2 tabular"
                >
                  <span className="flex h-36 flex-col items-center justify-end border-b border-line-strong">
                    <span className={cn('mb-1 text-[13px]', week === i ? 'font-semibold text-ink' : 'text-ink-2', done.length === 0 && 'sr-only')}>{done.length}</span>
                    <span className="sr-only"> finished, week of </span>
                    <span
                      className={cn('w-6 rounded-t-[4px] bg-accent transition-opacity', week !== i && 'opacity-45 group-hover:opacity-75')}
                      style={{ height: `${(done.length / most) * 80}%` }}
                    />
                  </span>
                  <span className={cn('mt-1.5 inline-block rounded-md px-0.5 leading-tight whitespace-nowrap max-[380px]:w-7 max-[380px]:whitespace-normal sm:px-1.5', week === i && 'bg-surface-2 font-semibold text-ink')}>{format(starts[i], 'MMM d')}</span>
                </button>
              ))}
            </div>
            {left && (
              <p className="mt-4 rounded-xl bg-surface-2 px-3 py-2 text-[13.5px]">
                <b className="font-semibold tabular">{open} open</b> · {left} at your recent pace
              </p>
            )}
            <section aria-live="polite" className="mt-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <h3 className="font-display text-[14px] font-bold">{span(week)}</h3>
                {logged.logged > 0 && (
                  <p className="text-[12.5px] text-ink-2 tabular">{formatEstimate(logged.minutes)} logged on {logged.logged}/{selected.length} tasks</p>
                )}
                {selected.length > 0 && (
                  <Button size="sm" variant="ghost" className="ml-auto pointer-coarse:h-11" disabled={finished.isFetching}
                    title="Download the completed tasks in this week"
                    onClick={() => onExport(starts[week], selected)}>
                    <Download className="size-4" aria-hidden />
                    CSV<span className="sr-only"> export for this week</span>
                  </Button>
                )}
              </div>
              <ul ref={list} className="scrollbar-thin -mx-2 mt-1 max-h-[32vh] overflow-y-auto">
                {selected.map(({ task, at, recorded }) => {
                  const spent = parseDescription(task.description).spent
                  return (
                    <li key={task.id}>
                      <button type="button" onClick={() => onOpenTask(task.id)} className="flex min-h-9 w-full items-center justify-between gap-3 rounded-lg px-2 py-2 text-left hover:bg-surface-2 pointer-coarse:min-h-11">
                        <span className="min-w-0 text-[14px] leading-snug break-words">
                          {task.title}
                          {spent !== undefined && <span className="block text-[12.5px] text-ink-2 tabular">{formatEstimate(spent)} logged</span>}
                        </span>
                        {recorded ? (
                          <time dateTime={at} className="shrink-0 text-[12.5px] text-ink-2 tabular">
                            <span className="sr-only">Finished </span>{format(new Date(at), 'MMM d')}
                          </time>
                        ) : <span className="shrink-0 text-[12.5px] text-ink-2">Date unknown</span>}
                      </button>
                    </li>
                  )
                })}
              </ul>
              {selected.length === 0 && <p className="mt-1 py-2 text-[14px] text-ink-2">{finished.isPending ? 'Loading…' : 'Nothing finished.'}</p>}
            </section>
          </div>
        )}
      </div>
    </Modal>
  )
}
