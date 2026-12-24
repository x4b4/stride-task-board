import { Check, Pause, Play, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSetStatus, useUpdateTask } from '../../hooks/queries'
import { parseDescription, serializeDescription } from '../../lib/checklist'
import { cn } from '../../lib/cn'
import { FOCUS_MINUTES, formatLeft, isRunning, newTimer, pause, start, timeLeft, type FocusTimer } from '../../lib/focusTimer'
import type { Task } from '../../lib/types'
import { Button, IconButton } from '../ui/Button'
import { FullScreen } from '../ui/Overlay'

const RING = 2 * Math.PI * 54

/** The last timer, so closing to look at the board doesn't lose it. */
let last: { taskId: string; timer: FocusTimer } | null = null

/** One task, its checklist and a timer. Nothing else on screen. */
export function FocusView({ task, onClose }: { task: Task; onClose: () => void }) {
  const update = useUpdateTask()
  const setStatus = useSetStatus()
  const [timer, setTimer] = useState(() => (last?.taskId === task.id ? last.timer : newTimer(25)))
  const [now, setNow] = useState(() => Date.now())
  const { prose, items, repeat, waitsOn } = parseDescription(task.description)
  const running = isRunning(timer, now)
  const left = timeLeft(timer, now)
  const clock = formatLeft(left)

  const change = (next: FocusTimer) => {
    last = { taskId: task.id, timer: next }
    setTimer(next)
    setNow(Date.now())
  }

  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(id)
  }, [running])

  // The browser tab shows the time while you work somewhere else.
  const tab = left === 0 ? 'Time’s up' : running ? clock : null
  useEffect(() => {
    if (!tab) return
    const before = document.title
    document.title = `${tab} · ${task.title}`
    return () => {
      document.title = before
    }
  }, [tab, task.title])

  const tick = (index: number) =>
    update(task.id, { description: serializeDescription(prose, items.map((item, i) => (i === index ? { ...item, done: !item.done } : item)), repeat, waitsOn) })

  return (
    <FullScreen onClose={onClose} label={`Focus: ${task.title}`}>
      <IconButton label="Close" onClick={onClose} className="absolute top-4 right-4 size-10">
        <X className="size-5" />
      </IconButton>
      <div className="m-auto flex w-full max-w-[460px] flex-col items-center px-5 py-16">
        <h2 className="max-w-full text-center font-display text-[26px] leading-tight font-bold tracking-[-0.02em] break-words sm:text-[32px]">{task.title}</h2>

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
          {FOCUS_MINUTES.map((minutes) => (
            <Button key={minutes} variant="ghost" size="sm" aria-pressed={timer.length === minutes * 60_000} onClick={() => change(newTimer(minutes))} className="aria-pressed:bg-surface-2 aria-pressed:text-ink">
              {minutes} min
            </Button>
          ))}
        </div>

        {items.length > 0 && (
          <ul aria-label="Checklist" className="mt-8 w-full">
            {items.map((item, i) => (
              <li key={i}>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 py-1.5 text-[15.5px] hover:bg-surface-2/60">
                  <input type="checkbox" checked={item.done} onChange={() => tick(i)} className="size-[18px] shrink-0 accent-accent" />
                  <span className={cn('min-w-0 break-words', item.done && 'text-ink-3 line-through')}>{item.text}</span>
                </label>
              </li>
            ))}
          </ul>
        )}

        {task.status !== 'done' && (
          <Button variant="primary" className="mt-8" onClick={() => (onClose(), setStatus(task, 'done'))}>
            <Check className="size-4" />
            Mark done
          </Button>
        )}
      </div>
    </FullScreen>
  )
}
