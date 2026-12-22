import { CalendarDays, LayoutGrid, List } from 'lucide-react'

/** In the order the V key goes through them. */
export const VIEWS = ['board', 'list', 'calendar'] as const
export type View = (typeof VIEWS)[number]
export const VIEW_META = {
  board: { label: 'Board view', icon: LayoutGrid },
  list: { label: 'List view', icon: List },
  calendar: { label: 'Calendar view', icon: CalendarDays },
}
