import { useEffect, useState } from 'react'
import { formatLeft, isRunning, timeLeft, type FocusTimer } from '../lib/focusTimer'

/** Keep ticking only while running; the deadline handles time spent in another tab. */
export function useFocusClock(timer: FocusTimer, win: Window = window) {
  const [now, setNow] = useState(() => Date.now())
  const running = isRunning(timer, now)
  const left = timeLeft(timer, now)
  useEffect(() => {
    if (!running) return
    const id = win.setInterval(() => setNow(Date.now()), 250)
    return () => win.clearInterval(id)
  }, [running, win])
  return { running, left, clock: formatLeft(left), syncClock: () => setNow(Date.now()) }
}
