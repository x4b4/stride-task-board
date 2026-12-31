import { CalendarDays, ChartNoAxesColumnIncreasing, Clock, Timer } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'
import { MAX_LIMIT, parseLimit } from '../../lib/columnLimits'
import type { Sort } from '../../lib/sort'
import { MenuButton, Popover } from '../ui/Popover'

const SORT_BY: { sort: Sort; name: string; icon: ReactNode }[] = [
  { sort: 'due', name: 'due date', icon: <CalendarDays className="size-4" /> },
  { sort: 'priority', name: 'priority', icon: <ChartNoAxesColumnIncreasing className="size-4" /> },
  { sort: 'shortest', name: 'time needed', icon: <Timer className="size-4" /> },
  { sort: 'logged', name: 'logged time', icon: <Clock className="size-4" /> },
]

/** The number beside a column's name. Click it to set the most tasks the column should hold, or to sort them. */
export function ColumnCount({ column, shown, total, limit, onLimitChange, onSort }: {
  column: string
  /** Tasks on screen, which a filter can make fewer than `total`. */
  shown: number
  total: number
  limit?: number
  onLimitChange: (limit?: number) => void
  /** Puts the column in order once. `done` finishes the sentence "tasks …". */
  onSort: (sort: Sort, done: string) => void
}) {
  const over = limit !== undefined && total > limit
  const text = shown !== total ? `${shown} of ${total}` : limit ? `${total} / ${limit}` : `${total}`
  const state = limit ? `${total} of at most ${limit} tasks${over ? ', over the limit' : ''}` : `${total} ${total === 1 ? 'task' : 'tasks'}, no limit`
  return (
    <Popover
      className="p-1.5"
      trigger={({ open, toggle }) => (
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          aria-label={`${text}. ${column}: ${state}. Set a limit or sort`}
          title={over ? 'Over the limit' : 'Set a limit or sort'}
          className={cn(
            'h-7 rounded-lg px-1.5 text-[13px] font-medium whitespace-nowrap transition-colors tabular',
            over ? 'bg-danger-soft text-danger' : 'text-ink-3 hover:bg-surface hover:text-ink',
          )}
        >
          {text}
        </button>
      )}
    >
      {(close) => (
        <form onSubmit={(e) => (e.preventDefault(), close())}>
          <label className="flex items-center gap-4 pb-1 pl-2.5 justify-between text-[13.5px] font-medium whitespace-nowrap">
            Most tasks
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_LIMIT}
              defaultValue={limit}
              placeholder="Any"
              onChange={(e) => onLimitChange(parseLimit(e.target.value))}
              className="h-9 w-16 rounded-lg bg-surface-2 px-2 text-[14px] outline-none placeholder:text-ink-3 focus:ring-2 focus:ring-accent"
            />
          </label>
          {total > 1 && (
            <div className="border-t border-line pt-1">
              {SORT_BY.map(({ sort, name, icon }) => (
                <MenuButton key={sort} icon={icon} onClick={() => (close(), onSort(sort, `sorted by ${name}`))}>
                  Sort by {name}
                </MenuButton>
              ))}
            </div>
          )}
        </form>
      )}
    </Popover>
  )
}
