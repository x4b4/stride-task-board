import { format } from 'date-fns'
import { Plus } from 'lucide-react'
import type { CalendarDay } from '../../lib/calendar'
import { cn } from '../../lib/cn'
import { IconButton } from '../ui/Button'

export function AddButton({ day, person, onAdd, className }: { day: CalendarDay; person?: string; onAdd: (due: string) => void; className?: string }) {
  return (
    <IconButton label={`New task due ${format(day.date, 'MMMM d')}${person ? `, ${person}` : ''}`} onClick={() => onAdd(day.iso)} className={cn('size-7', className)}>
      <Plus className="size-3.5" />
    </IconButton>
  )
}
