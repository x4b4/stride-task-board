import { cn } from '../../lib/cn'
import { MAX_LIMIT, parseLimit } from '../../lib/columnLimits'
import { Popover } from '../ui/Popover'

/** The number beside a column's name. Click it to set the most tasks the column should hold. */
export function ColumnCount({ column, shown, total, limit, onLimitChange }: {
  column: string
  /** Tasks on screen, which a filter can make fewer than `total`. */
  shown: number
  total: number
  limit?: number
  onLimitChange: (limit?: number) => void
}) {
  const over = limit !== undefined && total > limit
  const text = shown !== total ? `${shown} of ${total}` : limit ? `${total} / ${limit}` : `${total}`
  const state = limit ? `${total} of at most ${limit} tasks${over ? ', over the limit' : ''}` : `${total} ${total === 1 ? 'task' : 'tasks'}, no limit`
  return (
    <Popover
      className="p-3"
      trigger={({ open, toggle }) => (
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          aria-label={`${text}. ${column}: ${state}. Set a limit`}
          title={over ? 'Over the limit' : 'Set a limit'}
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
          <label className="flex items-center justify-between text-[13.5px] font-medium whitespace-nowrap">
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
        </form>
      )}
    </Popover>
  )
}
