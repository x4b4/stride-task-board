export const STATUSES = ['todo', 'in_progress', 'in_review', 'done'] as const
export type Status = (typeof STATUSES)[number]

export const PRIORITIES = ['high', 'normal', 'low'] as const
export type Priority = (typeof PRIORITIES)[number]

/** How often a finished task comes back. */
export const REPEATS = ['day', 'weekday', 'week', '2 weeks', 'month'] as const
export type Repeat = (typeof REPEATS)[number]

export interface Task {
  id: string
  user_id: string
  title: string
  description: string | null
  status: Status
  priority: Priority
  due_date: string | null // YYYY-MM-DD
  position: number
  created_at: string
  updated_at: string
  assignee_ids: string[]
  label_ids: string[]
  comment_count: number
}

/** Editable fields of a task, including its many-to-many links. */
export type TaskPatch = Partial<
  Pick<Task, 'title' | 'description' | 'status' | 'priority' | 'due_date' | 'position' | 'assignee_ids' | 'label_ids'>
>

export type NewTask = Pick<Task, 'title' | 'status'> & Omit<TaskPatch, 'title' | 'status' | 'position'>

export interface TeamMember {
  id: string
  name: string
  color: string
  created_at: string
}

export interface Label {
  id: string
  name: string
  color: string
  created_at: string
}

export interface Comment {
  id: string
  task_id: string
  body: string
  created_at: string
}

export type ActivityKind =
  | 'created'
  | 'status_changed'
  | 'priority_changed'
  | 'due_date_changed'
  | 'title_changed'
  | 'description_changed'
  | 'assigned'
  | 'unassigned'
  | 'labeled'
  | 'unlabeled'

export interface Activity {
  id: string
  task_id: string
  kind: ActivityKind
  meta: Record<string, string | null>
  created_at: string
}

export const DUE_FILTERS = ['overdue', 'today', 'soon', 'week', 'none'] as const
/** `soon` includes today and two more days; `week` means tomorrow through seven days from today. */
export type DueFilter = (typeof DUE_FILTERS)[number]

export const AVAILABILITY_FILTERS = ['ready', 'waiting', 'stuck'] as const
export type AvailabilityFilter = (typeof AVAILABILITY_FILTERS)[number]

export const CHECKLIST_FILTERS = ['open', 'complete', 'none'] as const
export type ChecklistFilter = (typeof CHECKLIST_FILTERS)[number]

/** Time needed: up to 30 minutes, up to 2 hours, longer, or not set. */
export const TIME_FILTERS = ['short', 'medium', 'long', 'none'] as const
export type TimeFilter = (typeof TIME_FILTERS)[number]

/** Actual recorded time is independent of an estimate. */
export const LOGGED_FILTERS = ['logged', 'unlogged'] as const
export type LoggedFilter = (typeof LOGGED_FILTERS)[number]

/** Stands in for a member id in filters to match tasks nobody is assigned to. */
export const UNASSIGNED = 'unassigned'

/** Stands in for a label id in filters to match tasks with no labels. */
export const UNLABELLED = 'unlabelled'

export interface Filters {
  search: string
  statuses: Status[]
  availability: AvailabilityFilter[]
  checklist: ChecklistFilter[]
  time: TimeFilter[]
  logged: LoggedFilter[]
  due: DueFilter[]
  priorities: Priority[]
  labelIds: string[]
  memberIds: string[]
}

export const EMPTY_FILTERS: Filters = { search: '', statuses: [], availability: [], checklist: [], time: [], logged: [], due: [], priorities: [], labelIds: [], memberIds: [] }
