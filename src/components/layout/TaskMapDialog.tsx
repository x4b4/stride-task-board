import { X } from 'lucide-react'
import { useMemo } from 'react'
import { cn } from '../../lib/cn'
import { dueBefore } from '../../lib/dateOrder'
import { taskMap, type Chain } from '../../lib/taskMap'
import type { Task } from '../../lib/types'
import { DueBadge, StatusIcon } from '../ui/Badges'
import { IconButton } from '../ui/Button'
import { Modal } from '../ui/Overlay'

const CARD = { width: 232, height: 84 }
const GAP = { x: 40, y: 12 }
const left = (column: number) => column * (CARD.width + GAP.x)
const top = (row: number) => row * (CARD.height + GAP.y)
const middle = (row: number) => top(row) + CARD.height / 2
/** A long map starts at the task it was opened from. */
const reveal = (el: HTMLElement | null) => el?.scrollIntoView({ block: 'nearest', inline: 'center' })

interface Props {
  tasks: Task[]
  waiting: Map<string, Task[]>
  /** Show only the chain with this task. */
  taskId?: string
  onOpenTask: (id: string) => void
  onClose: () => void
}

/** Which tasks wait on which, from left to right. */
export function TaskMapDialog({ tasks, waiting, taskId, onOpenTask, onClose }: Props) {
  const chains = useMemo(() => {
    const all = taskMap(tasks, waiting)
    return taskId ? all.filter((c) => c.tasks.some((t) => t.task.id === taskId)) : all
  }, [tasks, waiting, taskId])
  const widest = Math.max(0, ...chains.map((c) => left(c.columns) - GAP.x))
  const hasLoop = chains.some((c) => c.tasks.some((t) => t.inLoop))

  return (
    <Modal onClose={onClose} label="Task map" className="w-fit! max-w-full sm:max-w-[min(1100px,100%)]">
      <div className="flex items-center justify-between gap-6 py-4 pr-4 pl-5">
        <h2 className="font-display text-[20px] font-bold tracking-[-0.015em]">Task map</h2>
        <IconButton label="Close" onClick={onClose}>
          <X className="size-4" />
        </IconButton>
      </div>
      {hasLoop && <p className="px-5 pb-3 text-[13px] text-danger">Tasks marked Loop are waiting on each other.</p>}
      {chains.length > 0 ? (
        <div className="scrollbar-thin max-h-[70vh] overflow-auto px-5 pb-5">
          <div className="space-y-6" style={{ width: widest }}>
            {chains.map((chain) => (
              <ChainMap key={chain.tasks[0].task.id} chain={chain} waiting={waiting} taskId={taskId} onOpenTask={onOpenTask} />
            ))}
          </div>
        </div>
      ) : (
        <p className="px-5 pb-5 text-[14px] text-ink-2">Nothing is waiting.</p>
      )}
    </Modal>
  )
}

function ChainMap({ chain, waiting, taskId, onOpenTask }: { chain: Chain } & Pick<Props, 'waiting' | 'taskId' | 'onOpenTask'>) {
  const width = left(chain.columns) - GAP.x
  const height = top(chain.rows) - GAP.y
  return (
    <div className="relative" style={{ width, height }}>
      <svg width={width} height={height} aria-hidden className="absolute inset-0 text-ink-3">
        {chain.lines.map(({ from, to, points }) => (
          <g key={`${from}>${to}`} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d={line(points)} />
            <path d={`M${left(points.at(-1)!.column) - 7} ${middle(points.at(-1)!.row) - 4}l5 4-5 4`} />
          </g>
        ))}
      </svg>
      <ul>
        {chain.tasks.map(({ task, column, row, holdsUp, inLoop }) => {
          const on = waiting.get(task.id)
          const late = !inLoop && dueBefore(task, on)
          return (
            <li key={task.id} className="absolute" style={{ left: left(column), top: top(row), ...CARD }}>
              <button
                type="button"
                ref={task.id === taskId ? reveal : undefined}
                onClick={() => onOpenTask(task.id)}
                aria-current={task.id === taskId || undefined}
                className={cn(
                  'flex size-full flex-col justify-between rounded-xl border border-line-strong bg-surface p-2.5 text-left transition-colors hover:bg-surface-2',
                  task.id === taskId && 'border-accent ring-1 ring-accent',
                )}
              >
                <span className="flex gap-2">
                  <span className="mt-0.5">
                    <StatusIcon status={task.status} />
                  </span>
                  <span className="line-clamp-2 min-w-0 text-[13px] leading-snug font-medium break-words" title={task.title}>{task.title}</span>
                </span>
                <span className="flex h-5 items-center justify-between gap-1.5 text-[12px] whitespace-nowrap text-ink-2 tabular">
                  <span className="flex min-w-0 flex-1 items-center gap-1.5">
                    {inLoop && (
                      <span className="shrink-0 font-semibold text-danger" title="Circular wait">
                        <span>Loop</span><span className="sr-only"> (circular wait)</span>
                      </span>
                    )}
                    {late && <span className="shrink-0 font-semibold text-danger" title={`Due before ${late.title}`}>Too early</span>}
                    {holdsUp > 0 && <span className="truncate">Holds up {holdsUp}</span>}
                  </span>
                  {on && <span className="sr-only">, waiting on {on.map((t) => t.title).join(', ')}</span>}
                  {task.due_date && <DueBadge due={task.due_date} status={task.status} />}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** A line that leaves the first card, crosses any columns between at its own height, and meets the last card. */
function line(points: Chain['lines'][number]['points']): string {
  const [start, ...rest] = points
  let d = `M${left(start.column) + CARD.width} ${middle(start.row)}`
  let y = middle(start.row)
  rest.forEach((p, i) => {
    const x = left(p.column)
    const to = middle(p.row)
    d += `C${x - GAP.x / 2} ${y} ${x - GAP.x / 2} ${to} ${x - 2} ${to}`
    if (i < rest.length - 1) d += `H${x + CARD.width}`
    y = to
  })
  return d
}
