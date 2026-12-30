import { format } from 'date-fns'
import { ArrowLeft, ArrowRight, Check, ChevronDown, X } from 'lucide-react'
import { useEffect, useEffectEvent, useLayoutEffect, useRef, type ReactNode } from 'react'
import { useFinishedSince } from '../../hooks/queries'
import { cn } from '../../lib/cn'
import { NEXT_SHOWN, standupTurns, standupWaitingNote } from '../../lib/standup'
import { periodStart } from '../../lib/statusUpdate'
import { stuckLabel } from '../../lib/stuck'
import type { Task, TeamMember } from '../../lib/types'
import { Avatar } from '../ui/Avatar'
import { DueBadge, StatusIcon } from '../ui/Badges'
import { Button, IconButton } from '../ui/Button'
import { FullScreen } from '../ui/Overlay'

const NOBODY = 'nobody'

interface Props {
  tasks: Task[]
  members: TeamMember[]
  waiting: Map<string, Task[]>
  stuck: Map<string, number>
  /** Whose turn it is: a person's id, or empty to start with the first. */
  person: string
  /** Keep an expanded task list while its detail drawer is open. */
  expandedFor: string | null
  onExpandedChange: (id: string | null) => void
  onPersonChange: (id: string) => void
  onOpenTask: (id: string) => void
  onClose: () => void
}

/** Goes round the team one person at a time, big enough to share on a screen. */
export function StandupView({ tasks, members, waiting, stuck, person, expandedFor, onExpandedChange, onPersonChange, onOpenTask, onClose }: Props) {
  const since = periodStart('day')
  const finished = useFinishedSince(tasks, since)
  const visible = new Set(tasks.map((t) => t.id))
  const turns = standupTurns(tasks, finished.data?.map((f) => f.task) ?? [], members, waiting)
  const idOf = (at: number) => turns[at]?.member?.id ?? NOBODY
  const at = Math.max(0, turns.findIndex((_, i) => idOf(i) === person))
  const turn = turns.at(at)
  const last = at >= turns.length - 1
  const go = (to: number) => to !== at && turns[to] && onPersonChange(idOf(to))
  const expanded = expandedFor === idOf(at)
  const activeId = turn ? idOf(at) : null
  const team = useRef<HTMLDivElement>(null)
  const active = useRef<HTMLButtonElement>(null)
  // Reveal the current turn inside the strip without moving the page or stealing focus.
  useLayoutEffect(() => {
    const strip = team.current
    const button = active.current
    if (!strip || !button) return
    const viewport = strip.getBoundingClientRect()
    const item = button.getBoundingClientRect()
    const left = item.left - 4 - viewport.left
    const right = item.right + 4 - viewport.right
    if (left < 0 || right > 0) strip.scrollBy({ left: left < 0 ? left : right, behavior: 'instant' })
  }, [activeId, at])
  const more = Math.max(0, (turn?.next.length ?? 0) - NEXT_SHOWN)
  const finishedMessage = finished.isError ? (
    <span className="flex flex-wrap items-center gap-2">
      Couldn’t load finished tasks.
      <Button size="sm" onClick={() => void finished.refetch()}>Try again</Button>
    </span>
  ) : finished.isPending ? 'Loading…' : undefined

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return
    if (e.key === 'ArrowRight') go(at + 1)
    else if (e.key === 'ArrowLeft') go(at - 1)
  })
  useEffect(() => {
    const listener = (e: KeyboardEvent) => onKey(e)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])

  const row = (task: Task, note?: ReactNode) => (
    <li key={task.id}>
      <button type="button" onClick={() => onOpenTask(task.id)} className="flex w-full items-start gap-2.5 rounded-xl px-3 py-2.5 text-left hover:bg-surface-2">
        <span className="mt-1"><StatusIcon status={task.status} size={16} /></span>
        <span className="min-w-0">
          <span className="block text-[17px] leading-snug font-medium break-words">{task.title}</span>
          {(note || (task.due_date && task.status !== 'done')) && (
            <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13.5px] text-ink-2">
              {task.due_date && task.status !== 'done' && <DueBadge due={task.due_date} status={task.status} />}
              {note}
            </span>
          )}
        </span>
      </button>
    </li>
  )
  const section = (title: string, rows: ReactNode[], empty: ReactNode = 'Nothing', after?: ReactNode) => (
    <section aria-label={title} className="min-w-0 rounded-2xl bg-surface p-3">
      <h3 className="px-3 pt-1.5 pb-1 font-display text-[15px] font-bold text-ink-2">{title}</h3>
      {rows.length > 0 ? <ul>{rows}</ul> : <div className="px-3 py-2.5 text-[15px] text-ink-2">{empty}</div>}
      {after}
    </section>
  )

  return (
    <FullScreen onClose={onClose} label="Stand-up">
      <div className="mx-auto flex w-full max-w-[1180px] flex-col px-4 py-4 sm:px-8 sm:py-6">
        <div className="flex items-center gap-2">
          <div ref={team} role="group" aria-label="Team" className="scrollbar-thin -my-2 flex min-w-0 flex-1 gap-1 overflow-x-auto px-1 py-2">
            {turns.map(({ member }, i) => (
              <button
                key={idOf(i)}
                type="button"
                ref={i === at ? active : undefined}
                aria-pressed={i === at}
                aria-label={member?.name ?? 'Nobody'}
                title={member?.name ?? 'Nobody'}
                onClick={() => go(i)}
                className={cn('flex shrink-0 items-center justify-center rounded-full p-1 ring-2 transition-colors pointer-coarse:size-11', i === at ? 'ring-volt' : 'ring-transparent hover:ring-line-strong')}
              >
                {member ? <Avatar member={member} size={32} /> : <span className="block size-8 rounded-full border-2 border-dashed border-line-strong" />}
              </button>
            ))}
          </div>
          <IconButton label="Close" onClick={onClose} className="size-10">
            <X className="size-5" />
          </IconButton>
        </div>

        {turn ? (
          <>
            <div role="status" className="mt-6 mb-5 flex items-baseline gap-3 sm:mt-10 sm:mb-7">
              <h2 className="min-w-0 font-display text-[32px] leading-tight font-bold tracking-[-0.02em] break-words sm:text-[44px]">{turn.member?.name ?? 'Nobody'}</h2>
              <span className="shrink-0 text-[14px] text-ink-2 tabular">{at + 1} of {turns.length}</span>
            </div>
            <div key={idOf(at)} className="animate-fade-in grid items-start gap-3 md:grid-cols-3">
              {section(`Done since ${format(since, 'EEEE')}`, turn.finished.map((t) => row(t)), finishedMessage)}
              {section('Doing', turn.doing.map((t) => row(t, stuck.has(t.id) && <span className="font-medium text-warning">{stuckLabel(stuck.get(t.id)!)}</span>)))}
              <div className="grid gap-3">
                {turn.waiting.length > 0 && section('Waiting', turn.waiting.map((t) => row(t, standupWaitingNote(waiting.get(t.id)!, visible))))}
                {section('Up next', turn.next.slice(0, NEXT_SHOWN).map((t) => row(t)), undefined, more > 0 && (
                  <>
                    <button type="button" aria-expanded={expanded} aria-controls="standup-more-next"
                      onClick={() => onExpandedChange(expanded ? null : idOf(at))}
                      className="flex min-h-9 w-full items-center gap-1.5 rounded-lg px-3 text-left text-[13.5px] font-medium text-accent-ink hover:bg-surface-2 pointer-coarse:min-h-11">
                      <ChevronDown className={cn('size-4', expanded && 'rotate-180')} aria-hidden />
                      {expanded ? 'Show less' : `Show ${more} more`}
                    </button>
                    <ul id="standup-more-next" hidden={!expanded}>
                      {expanded && turn.next.slice(NEXT_SHOWN).map((t) => row(t))}
                    </ul>
                  </>
                ))}
              </div>
            </div>
            <div className="sticky bottom-0 mt-auto flex justify-end gap-2 bg-canvas pt-5 pb-1">
              <Button className="h-11" disabled={at === 0} onClick={() => go(at - 1)}>
                <ArrowLeft className="size-4" />
                Back
              </Button>
              <Button variant="primary" autoFocus className="h-11 min-w-28" onClick={() => (last ? onClose() : go(at + 1))}>
                {last ? 'Finish' : 'Next'}
                {last ? <Check className="size-4" /> : <ArrowRight className="size-4" />}
              </Button>
            </div>
          </>
        ) : (
          <div role={finished.isError ? 'alert' : 'status'} className="m-auto text-[17px] text-ink-2">{finishedMessage ?? 'Nothing to talk about.'}</div>
        )}
      </div>
    </FullScreen>
  )
}
