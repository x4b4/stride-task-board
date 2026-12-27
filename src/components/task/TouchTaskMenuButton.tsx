import { Ellipsis } from 'lucide-react'
import type { Point } from '../../lib/menuPlace'
import type { Task } from '../../lib/types'

/** `due` opens only the due date choices. */
export type OpenTaskMenu = (id: string, at: Point, part?: 'due') => void

/** On touch screens a long press drags, so give the task menu its own tap target. */
export function TouchTaskMenuButton({ task, onMenu }: { task: Task; onMenu: OpenTaskMenu }) {
  return (
    <button
      type="button"
      data-task-menu
      aria-label={`Change “${task.title}”`}
      aria-haspopup="dialog"
      className="relative z-10 hidden size-9 shrink-0 items-center justify-center rounded-lg text-ink-3 hover:bg-surface-2 hover:text-ink max-sm:inline-flex pointer-coarse:inline-flex"
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') e.stopPropagation()
      }}
      onClick={(e) => {
        e.stopPropagation()
        const rect = e.currentTarget.getBoundingClientRect()
        onMenu(task.id, { x: rect.left, y: rect.bottom })
      }}
    >
      <Ellipsis className="size-4" aria-hidden />
    </button>
  )
}
