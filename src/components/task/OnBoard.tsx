import { STATUS_META } from '../../lib/constants'
import type { Task } from '../../lib/types'

/** Says a task with this title is on the board already, and where. */
export const OnBoard = ({ task }: { task: Task }) => (
  <span className="font-medium text-ink-2">Already on your board: {STATUS_META[task.status].label}</span>
)
