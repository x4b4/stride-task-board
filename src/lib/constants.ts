import type { Priority, Status } from './types'

export const STATUS_META: Record<Status, { label: string; color: string; hint: string }> = {
  todo: { label: 'To Do', color: '#8B8D98', hint: 'Ideas and work that is ready to pick up.' },
  in_progress: { label: 'In Progress', color: '#E8A10C', hint: 'Work someone is actively on.' },
  in_review: { label: 'In Review', color: '#6E56CF', hint: 'Waiting for feedback or sign-off.' },
  done: { label: 'Done', color: '#30A46C', hint: 'Shipped. Nice work.' },
}

export const PRIORITY_META: Record<Priority, { label: string; bars: number; color: string }> = {
  high: { label: 'High', bars: 3, color: 'var(--danger)' },
  normal: { label: 'Normal', bars: 2, color: 'var(--ink-2)' },
  low: { label: 'Low', bars: 1, color: 'var(--ink-3)' },
}

/** Palette offered for team members and labels. Chosen to read on light and dark. */
export const SWATCHES = [
  '#6E56CF', '#3E63DD', '#0D9488', '#30A46C', '#E8A10C', '#F76B15', '#E5484D', '#D6409F', '#8B8D98',
]
