import { cn } from '../../lib/cn'
import { formatEstimate, formatHours } from '../../lib/duration'
import { openWorkload } from '../../lib/estimate'
import type { Task } from '../../lib/types'

/** Compact estimated remaining time; a + means some selected work has no estimate. */
export function OpenWorkload({ tasks, className }: { tasks: readonly Task[]; className?: string }) {
  const { minutes, estimated, unestimated } = openWorkload(tasks)
  if (estimated === 0) return null
  const total = estimated + unestimated
  const label = `${formatEstimate(minutes)} estimated for ${estimated} of ${total} open ${total === 1 ? 'task' : 'tasks'}${unestimated ? '; more time not estimated' : ''}`
  return (
    <span role="img" aria-label={label} title={label}
      className={cn('block min-w-0 truncate text-[12px] font-medium text-ink-2 tabular', className)}>
      {formatHours(minutes)}{unestimated > 0 && '+'} est.
    </span>
  )
}
