import { CalendarDays, Repeat, Timer, X } from 'lucide-react'
import { cn } from '../../lib/cn'
import { PRIORITY_META } from '../../lib/constants'
import { formatDue } from '../../lib/dates'
import { formatEstimate } from '../../lib/duration'
import type { QuickAddMatch } from '../../lib/quickAdd'
import { repeatLabel } from '../../lib/repeat'
import { Avatar } from '../ui/Avatar'
import { PriorityIcon } from '../ui/Badges'

/** What was picked up from the text. With `onKeep`, clicking one puts its words back in the title. */
export function QuickAddMatches({ matches, label, onKeep }: { matches: QuickAddMatch[]; label: string; onKeep?: (raw: string) => void }) {
  return (
    <ul className="flex flex-wrap gap-1" aria-label={label}>
      {matches.map((m) => (
        <li key={m.raw} className="max-w-full">
          {!onKeep ? (
            <span className={CHIP}><Chip match={m} /></span>
          ) : <button
            type="button"
            // Keep the cursor in the text box, so typing carries on.
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              // The chip goes away, so give its focus to the text first. Losing it would add the task.
              if (document.activeElement === e.currentTarget) e.currentTarget.closest('[data-quick-add]')?.querySelector('textarea')?.focus({ preventScroll: true })
              onKeep(m.raw)
            }}
            title={`Keep “${m.raw}” in the title instead`}
            className={cn(CHIP, 'hover:text-ink pointer-coarse:h-8')}
          >
            <Chip match={m} />
            <span className="sr-only">. Keep “{m.raw}” in the title instead</span>
            <X className="size-3 shrink-0" aria-hidden />
          </button>}
        </li>
      ))}
    </ul>
  )
}

const CHIP = 'inline-flex h-6 max-w-full items-center gap-1.5 rounded-md bg-surface-2 px-1.5 text-[12px] font-medium text-ink-2'

function Chip({ match }: { match: QuickAddMatch }) {
  return (
    <>
      <span className="inline-flex shrink-0" aria-hidden>
        <MatchIcon match={match} />
      </span>
      <span className="truncate">{describe(match)}</span>
    </>
  )
}

function describe(match: QuickAddMatch): string {
  switch (match.kind) {
    case 'due':
      return `Due ${formatDue(match.date)}`
    case 'repeat':
      return `${repeatLabel(match.repeat)}${match.date ? `, from ${formatDue(match.date)}` : ''}`
    case 'priority':
      return `${PRIORITY_META[match.priority].label} priority`
    case 'estimate':
      return `Takes ${formatEstimate(match.minutes)}`
    case 'label':
      return match.label.name
    case 'member':
      return match.member.name
  }
}

function MatchIcon({ match }: { match: QuickAddMatch }) {
  switch (match.kind) {
    case 'due':
      return <CalendarDays className="size-3" />
    case 'repeat':
      return <Repeat className="size-3" />
    case 'priority':
      return <PriorityIcon priority={match.priority} />
    case 'estimate':
      return <Timer className="size-3" />
    case 'label':
      return <span className="size-2.5 rounded-[3px]" style={{ backgroundColor: match.label.color }} />
    case 'member':
      return <Avatar member={match.member} size={16} />
  }
}
