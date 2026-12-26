import { Check, Pause, Play } from 'lucide-react'
import { createPortal } from 'react-dom'
import { useFocusClock } from '../../hooks/useFocusClock'
import { isRunning, pause, start, type FocusTimer } from '../../lib/focusTimer'
import type { Task } from '../../lib/types'
import { Button, IconButton } from '../ui/Button'

/** The focus timer in its own small window, for working in another app. */
export function FloatingTimer({ win, task, timer, onTimerChange, onDone }: {
  win: Window; task: Task; timer: FocusTimer; onTimerChange: (timer: FocusTimer) => void; onDone: () => void
}) {
  // This window is in view, so its clock keeps ticking while the browser slows the hidden tab's.
  const { running, left, clock, syncClock } = useFocusClock(timer, win)
  return createPortal(
    <main className="flex h-dvh flex-col justify-center gap-2 px-4">
      <h1 className="truncate text-[13.5px] font-medium text-ink-2" title={task.title}>{task.title}</h1>
      <div className="flex items-center gap-2">
        <span role="timer" aria-label="Time left" className="flex-1 font-display text-[40px] leading-none font-bold tabular">{clock}</span>
        <span role="status" className="text-[13px] text-ink-2">{left === 0 && 'Time’s up'}</span>
        <IconButton label={running ? 'Pause' : 'Start'} className="size-10 bg-surface text-ink" onClick={() => {
          syncClock()
          onTimerChange(isRunning(timer, Date.now()) ? pause(timer, Date.now()) : start(timer, Date.now()))
        }}>
          {running ? <Pause className="size-4" /> : <Play className="size-4" />}
        </IconButton>
        <Button variant="primary" aria-label="Mark done" title="Mark done" className="h-10! w-10 px-0!" onClick={onDone}>
          <Check className="size-4" />
        </Button>
      </div>
    </main>,
    win.document.body,
  )
}
