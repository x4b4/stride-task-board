import type { SyntheticEvent } from 'react'
import { useUpdateTask } from '../../hooks/queries'
import type { Renaming } from '../../hooks/useRenaming'
import type { Task } from '../../lib/types'
import { EditableText } from '../ui/EditableText'

const stop = (e: SyntheticEvent) => e.stopPropagation()

/** A task's title as a text box, on its card or row. Presses and keys stay inside it, so they never drag or open the task. */
export function RenameTask({ task, onDone }: { task: Task; onDone: Renaming['onDone'] }) {
  const update = useUpdateTask()
  return (
    <div className="relative z-10 min-w-0 flex-1 basis-40 select-text" onMouseDown={stop} onTouchStart={stop} onKeyDown={stop} onClick={stop} onContextMenu={stop}>
      <EditableText
        autoFocus
        required
        value={task.title}
        placeholder="Task title"
        maxLength={200}
        onSave={(title) => void update(task.id, { title })}
        onDone={onDone}
        className="-my-0.5 text-[14px] leading-snug font-medium text-ink ring-2 ring-accent max-sm:text-base"
      />
    </div>
  )
}
