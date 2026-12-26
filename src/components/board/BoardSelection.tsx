import { useEffect, useRef } from 'react'
import { useBulkUpdate, useDeleteTasks } from '../../hooks/queries'
import type { Task } from '../../lib/types'
import type { BoardProps } from './Board'
import { SelectionBar } from './SelectionBar'

type Props = Pick<BoardProps, 'members' | 'labels' | 'onTickedChange' | 'onFocusTasks' | 'onExportTasks'> & {
  /** The ones on screen. */
  tasks: Task[]
  ticked: Set<string>
}

/** The bar over the board while cards are ticked. */
export function BoardSelection({ tasks, ticked, members, labels, onTickedChange, onFocusTasks, onExportTasks }: Props) {
  const selected = tasks.filter((t) => ticked.has(t.id))
  const bulkUpdate = useBulkUpdate()
  const deleteTasks = useDeleteTasks()
  const selectAllRef = useRef<HTMLInputElement>(null)
  const partly = selected.length > 0 && selected.length < tasks.length
  useEffect(() => {
    // A half-ticked box can only be set from code.
    if (selectAllRef.current) selectAllRef.current.indeterminate = partly
  }, [partly])
  return (
    <div className="shrink-0 px-4 sm:px-6">
      <SelectionBar
        selected={selected}
        total={tasks.length}
        members={[...members.values()]}
        labels={[...labels.values()]}
        selectAllRef={selectAllRef}
        onSelectAll={(on) => onTickedChange(new Set(on ? tasks.map((t) => t.id) : []))}
        onChange={(change, done) => bulkUpdate(selected, change, done)}
        onFocus={onFocusTasks}
        onExport={onExportTasks ? () => onExportTasks(selected) : undefined}
        onDelete={() => (deleteTasks(selected), onTickedChange(null))}
        onClose={() => onTickedChange(null)}
      />
    </div>
  )
}
