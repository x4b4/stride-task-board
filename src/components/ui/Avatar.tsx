import { cn } from '../../lib/cn'
import type { Point } from '../../lib/menuPlace'
import type { TeamMember } from '../../lib/types'
import { PartButton } from './Badges'

function initials(name: string) {
  const parts = name.trim().split(/\s+/)
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? (parts.at(-1)?.[0] ?? '') : '')).toUpperCase()
}

export function Avatar({ member, size = 22, className }: { member: Pick<TeamMember, 'name' | 'color'>; size?: number; className?: string }) {
  return (
    <span
      title={member.name}
      className={cn('inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white select-none', className)}
      style={{ width: size, height: size, backgroundColor: member.color, fontSize: Math.round(size * 0.42) }}
    >
      {initials(member.name)}
    </span>
  )
}

export function AvatarStack({ members, max = 3, size = 22 }: { members: TeamMember[]; max?: number; size?: number }) {
  if (members.length === 0) return null
  const shown = members.slice(0, max)
  const extra = members.length - shown.length
  return (
    <div role="img" className="flex items-center -space-x-1.5" aria-label={`Assigned to ${members.map((m) => m.name).join(', ')}`}>
      {shown.map((m) => (
        <Avatar key={m.id} member={m} size={size} className="ring-2 ring-surface" />
      ))}
      {extra > 0 && (
        <span
          className="inline-flex items-center justify-center rounded-full bg-surface-2 font-semibold text-ink-2 ring-2 ring-surface"
          style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }}
        >
          +{extra}
        </span>
      )}
    </div>
  )
}

/** Who has a task, as a button that changes them. */
export function PeopleButton({ members, size = 22, onPick }: { members: TeamMember[]; size?: number; onPick?: (at: Point) => void }) {
  if (!onPick || members.length === 0) return <AvatarStack members={members} size={size} />
  return (
    <PartButton part="people" onPick={onPick} className="block shrink-0 rounded-full text-ink-3 pointer-coarse:after:-inset-3">
      <span className="sr-only">{`Assigned to ${members.map((m) => m.name).join(', ')}. Change people`}</span>
      <span aria-hidden><AvatarStack members={members} size={size} /></span>
    </PartButton>
  )
}
