import { ArrowRight, Check, ChevronDown, Pause, PictureInPicture2, Play, Timer, Volume2, VolumeX, X } from 'lucide-react'
import { useEffect, useId, useRef, useState, type CSSProperties } from 'react'
import { useSetStatus, useUpdateTask } from '../../hooks/queries'
import { useFocusClock } from '../../hooks/useFocusClock'
import { parseDescription, toggleChecklistItem } from '../../lib/checklist'
import { cn } from '../../lib/cn'
import { formatEstimate } from '../../lib/duration'
import { focusLengths, newTimer, pause, start, type FocusTimer } from '../../lib/focusTimer'
import { parseMarkdown } from '../../lib/markdown'
import type { Task } from '../../lib/types'
import { Button, IconButton } from '../ui/Button'
import { FormattedText } from '../ui/FormattedText'
import { LinkedText } from '../ui/LinkedText'
import { FullScreen } from '../ui/Overlay'

const RING = 2 * Math.PI * 54

/** The clock, also shown in the browser tab. */
function useTabClock(timer: FocusTimer, title: string) {
  const focus = useFocusClock(timer)
  const tab = focus.left === 0 ? 'Time’s up' : focus.running ? focus.clock : null
  useEffect(() => {
    if (!tab) return
    const before = document.title
    document.title = `${tab} · ${title}`
    return () => { document.title = before }
  }, [tab, title])
  return focus
}

/** A compact way back to the current session, even when the task is filtered out. */
export function FocusResume({ task, timer, onOpen, onDismiss }: { task: Task; timer: FocusTimer; onOpen: () => void; onDismiss: () => void }) {
  const { running, left, clock } = useTabClock(timer, task.title)
  const readout = left === 0 ? 'Time’s up' : running || left === timer.length ? clock : `${clock} · Paused`
  return (
    <div className="mx-4 mb-3 flex items-center rounded-xl bg-surface shadow-card sm:mx-6">
      <button type="button" id="resume-focus" onClick={onOpen}
        className="flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-xl px-3 text-[13px] font-medium hover:bg-surface-2">
        <Timer className="size-4 shrink-0 text-accent-ink" aria-hidden />
        <span className="min-w-0 flex-1 truncate text-left"><span className="sr-only">Return to focus: </span>{task.title}</span>
        <span className="shrink-0 tabular text-ink-2">{readout}</span>
      </button>
      <IconButton label="Dismiss focus timer" onClick={onDismiss} className="mx-1 shrink-0">
        <X className="size-3.5" />
      </IconButton>
    </div>
  )
}

/** Leave enough scroll room above notifications without hiding their Undo buttons. */
function useFocusToastClearance(inQueue: boolean) {
  const [clearance, setClearance] = useState(0)
  useEffect(() => {
    if (!inQueue) return
    const notifications = document.querySelector('section[aria-label^="Notifications"]')
    if (!notifications) return
    let frame = 0
    const measure = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const toasts = [...notifications.querySelectorAll<HTMLElement>(
          '[data-sonner-toast][data-y-position="bottom"][data-visible="true"][data-removed="false"]',
        )]
        // A toast may still be sliding into place. Reserve at least its full height.
        const covered = Math.max(0, ...toasts.map((toast) =>
          Math.max(window.innerHeight - toast.getBoundingClientRect().top, toast.offsetHeight + 16)))
        setClearance(covered ? Math.ceil(covered + 16) : 0)
      })
    }
    const resize = new ResizeObserver(measure)
    const watch = () => {
      resize.disconnect()
      notifications.querySelectorAll('[data-sonner-toast]').forEach((toast) => resize.observe(toast))
      measure()
    }
    const changes = new MutationObserver(watch)
    changes.observe(notifications, {
      childList: true, subtree: true, attributes: true,
      attributeFilter: ['data-visible', 'data-removed', 'data-mounted', 'data-expanded', 'style'],
    })
    notifications.addEventListener('transitionend', measure)
    window.addEventListener('resize', measure)
    watch()
    return () => {
      changes.disconnect()
      resize.disconnect()
      cancelAnimationFrame(frame)
      notifications.removeEventListener('transitionend', measure)
      window.removeEventListener('resize', measure)
    }
  }, [inQueue])
  return clearance
}

/** One task, its checklist and a timer. Nothing else on screen. */
export function FocusView({ task, timer: saved, place, next, sound, onSoundChange, onFloat, onNext, onTimerChange, onClose }: {
  task: Task; timer?: FocusTimer
  /** Where this task is among several picked together, such as "2 of 4". */
  place?: string
  next?: Task
  /** Whether a chime plays when the timer runs out. */
  sound: boolean
  onSoundChange: (on: boolean) => void
  /** Moves the timer to a small window on top of other apps, where the browser can. */
  onFloat?: () => void
  onNext: () => void
  onTimerChange: (timer: FocusTimer) => void; onClose: () => void
}) {
  const update = useUpdateTask()
  const setStatus = useSetStatus()
  const [notesOpen, setNotesOpen] = useState(false)
  const [hideDone, setHideDone] = useState(false)
  const hideButton = useRef<HTMLButtonElement>(null)
  const checkboxes = useRef(new Map<number, HTMLInputElement>())
  const notesId = useId()
  const toastClearance = useFocusToastClearance(!!place)
  const { prose, items, estimate, spent } = parseDescription(task.description)
  const done = items.filter((item) => item.done).length
  if (!done && hideDone) setHideDone(false)
  const notes = parseMarkdown(prose)
  const { choices, first } = focusLengths(estimate)
  const [unused] = useState(() => newTimer(first))
  const timer = saved ?? unused
  const { running, left, clock, syncClock } = useTabClock(timer, task.title)
  const change = (next: FocusTimer) => {
    syncClock()
    onTimerChange(next)
  }

  const tick = (index: number, input: HTMLInputElement) => {
    const updated = update(task.id, { description: toggleChecklistItem(task.description, index) })
    // A checked row disappears in the remaining-steps view. Keep keyboard focus
    // on the following step, the preceding one, or the button to reveal them.
    if (updated && hideDone && !items[index].done && input === document.activeElement) {
      const following = items.findIndex((item, i) => i > index && !item.done)
      const preceding = items.reduce((last, item, i) => i < index && !item.done ? i : last, -1)
      const next = checkboxes.current.get(following >= 0 ? following : preceding) ?? hideButton.current
      next?.focus()
    }
  }

  return (
    <FullScreen onClose={onClose} label={`Focus: ${task.title}`}>
      <IconButton label="Chime when time’s up" aria-pressed={sound} onClick={() => onSoundChange(!sound)} className="absolute top-4 right-16 size-10">
        {sound ? <Volume2 className="size-5" /> : <VolumeX className="size-5" />}
      </IconButton>
      {onFloat && task.status !== 'done' && (
        <IconButton label="Keep timer on top" onClick={() => (change(timer), onFloat())} className="absolute top-4 right-28 size-10">
          <PictureInPicture2 className="size-5" />
        </IconButton>
      )}
      <IconButton label="Close" onClick={onClose} className="absolute top-4 right-4 size-10">
        <X className="size-5" />
      </IconButton>
      <div className="m-auto flex w-full max-w-[460px] flex-col items-center px-5 py-16 max-sm:pb-[max(4rem,var(--focus-toast-clearance))]"
        style={{ '--focus-toast-clearance': `${toastClearance}px` } as CSSProperties}>
        {place && (
          <div className="mb-3 flex min-h-8 items-center gap-1 text-[13px] font-medium text-ink-2 tabular">
            <span>{place}</span>
            {next && (
              <Button variant="ghost" size="sm" aria-label={`Next: ${next.title}`} title={next.title} onClick={onNext}>
                Next
                <ArrowRight className="size-3.5" />
              </Button>
            )}
          </div>
        )}
        <h2 className="max-w-full text-center font-display text-[26px] leading-tight font-bold tracking-[-0.02em] break-words sm:text-[32px]">{task.title}</h2>
        {spent && (
          <p className={cn('mt-2 text-[13px] tabular', estimate && spent > estimate ? 'text-danger' : 'text-ink-2')}>
            {estimate ? `${formatEstimate(spent)} of ${formatEstimate(estimate)} spent` : `${formatEstimate(spent)} spent`}
          </p>
        )}

        <div className="relative mt-8 size-52">
          <svg viewBox="0 0 120 120" className="size-full -rotate-90" fill="none" strokeWidth={6} aria-hidden>
            <circle cx={60} cy={60} r={54} className="stroke-surface-2" />
            <circle cx={60} cy={60} r={54} strokeLinecap="round" strokeDasharray={RING} strokeDashoffset={RING * (1 - left / timer.length)} className={cn('stroke-volt', left === 0 && 'opacity-0')} />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span role="timer" aria-label="Time left" className="font-display text-[44px] leading-none font-bold tabular">
              {clock}
            </span>
            <span role="status" className="absolute top-[62%] text-[13px] text-ink-2">
              {left === 0 && 'Time’s up'}
            </span>
          </div>
        </div>

        <Button autoFocus className="mt-6 min-w-32" onClick={() => change(running ? pause(timer, Date.now()) : start(timer, Date.now()))}>
          {running ? <Pause className="size-4" /> : <Play className="size-4" />}
          {running ? 'Pause' : 'Start'}
        </Button>
        <div role="group" aria-label="Minutes" className={cn('mt-3 flex gap-1', running && 'invisible')}>
          {choices.map((minutes) => (
            <Button key={minutes} variant="ghost" size="sm" aria-pressed={timer.length === minutes * 60_000} onClick={() => change(newTimer(minutes))} className="aria-pressed:bg-surface-2 aria-pressed:text-ink">
              {minutes < 60 ? `${minutes} min` : formatEstimate(minutes)}
            </Button>
          ))}
        </div>

        {prose && (
          <div className="mt-6 w-full min-w-0 rounded-xl bg-surface">
            <button type="button" aria-expanded={notesOpen} aria-controls={notesId} onClick={() => setNotesOpen((open) => !open)}
              className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl px-3 text-left text-[14px] font-medium text-ink-2 hover:bg-surface-2 hover:text-ink">
              Notes
              <ChevronDown className={cn('size-4 shrink-0 transition-transform', notesOpen && 'rotate-180')} aria-hidden />
            </button>
            <div id={notesId} hidden={!notesOpen} className="px-3 pb-3 text-[14px] leading-relaxed text-ink-2">
              <FormattedText blocks={notes} />
            </div>
          </div>
        )}

        {items.length > 0 && (
          <div className="mt-8 w-full">
            <div className="flex min-h-8 items-center justify-between gap-2 px-3">
              <span aria-live="polite" aria-atomic="true" className="text-[13px] font-medium text-ink-2 tabular">{done} of {items.length} done</span>
              {done > 0 && (
                <Button ref={hideButton} variant="ghost" size="sm" onClick={() => setHideDone((hide) => !hide)} className="pointer-coarse:min-h-11">
                  {hideDone ? 'Show done' : 'Hide done'}
                </Button>
              )}
            </div>
            <ul aria-label="Checklist">
              {items.map((item, i) => hideDone && item.done ? null : (
                <li key={i}>
                  <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 py-1.5 text-[15.5px] hover:bg-surface-2/60">
                    <input type="checkbox" checked={item.done}
                      ref={(el) => { if (el) checkboxes.current.set(i, el); else checkboxes.current.delete(i) }}
                      onChange={(e) => tick(i, e.currentTarget)} className="size-[18px] shrink-0 accent-accent" />
                    <span className={cn('min-w-0 break-words', item.done && 'text-ink-3 line-through')}><LinkedText text={item.text} /></span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        )}

        {task.status !== 'done' && (
          <Button variant="primary" className="mt-8 max-sm:scroll-mb-[var(--focus-toast-clearance)]" onClick={() => (next ? onNext() : onClose(), setStatus(task, 'done'))}>
            <Check className="size-4" />
            Mark done
          </Button>
        )}
      </div>
    </FullScreen>
  )
}
