import type { AvailabilityFilter, ChecklistFilter, DueFilter, LoggedFilter, Priority, Status, TimeFilter } from './types'

export const STATUS_META: Record<Status, { label: string; color: string; hint: string }> = {
  todo: { label: 'To Do', color: '#77829B', hint: 'Ideas and work that is ready to pick up.' },
  in_progress: { label: 'In Progress', color: '#DB8400', hint: 'Work someone is actively on.' },
  in_review: { label: 'In Review', color: '#A24BD8', hint: 'Waiting for feedback or sign-off.' },
  done: { label: 'Done', color: '#1F9D6B', hint: 'Finished work lands here.' },
}

export const PRIORITY_META: Record<Priority, { label: string; bars: number; color: string }> = {
  high: { label: 'High', bars: 3, color: 'var(--danger)' },
  normal: { label: 'Normal', bars: 2, color: 'var(--ink-2)' },
  low: { label: 'Low', bars: 1, color: 'var(--ink-3)' },
}

export const DUE_META: Record<DueFilter, { label: string; color: string }> = {
  overdue: { label: 'Overdue', color: 'var(--danger)' },
  today: { label: 'Today', color: 'var(--warning)' },
  soon: { label: 'Due soon', color: 'var(--warning)' },
  week: { label: 'Next 7 days', color: 'var(--accent)' },
  none: { label: 'No due date', color: 'var(--line-strong)' },
}

export const AVAILABILITY_LABELS: Record<AvailabilityFilter, string> = { ready: 'Ready', waiting: 'Waiting', stuck: 'Stuck' }

export const CHECKLIST_LABELS: Record<ChecklistFilter, string> = { open: 'Open steps', complete: 'All checked', none: 'No checklist' }
export const TIME_LABELS: Record<TimeFilter, string> = { short: '30 minutes or less', medium: '30 minutes to 2 hours', long: 'Over 2 hours', none: 'No time set' }
export const LOGGED_LABELS: Record<LoggedFilter, string> = { logged: 'Has logged time', unlogged: 'No logged time' }

/** Palette for team members and labels. Each is dark enough for white initials (4.5:1 or better). */
export const SWATCHES = [
  { value: '#2B6BE4', name: 'Blue' },
  { value: '#7048C6', name: 'Purple' },
  { value: '#C43A92', name: 'Pink' },
  { value: '#C2374A', name: 'Red' },
  { value: '#B4530F', name: 'Orange' },
  { value: '#8A6500', name: 'Gold' },
  { value: '#23794C', name: 'Green' },
  { value: '#0B7A70', name: 'Teal' },
  { value: '#5D6880', name: 'Slate' },
] as const
