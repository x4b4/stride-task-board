import { useCallback, useEffect, useRef, useState } from 'react'
import { taskFromHash, taskHash } from '../lib/taskLink'

/** Marks history entries added here, so closing knows whether there is a board to go back to. */
const OPENED = { strideTask: true }

// A reload can cancel a traversal that was still on its way out of the task.
// Keep the pending close on that history entry, not in task or browser storage.
const closing = () => history.state?.strideClosing === true && !!taskFromHash(location.hash)
const resumedClose = () => closing() &&
  (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'reload'

const clearClosing = () => {
  if (closing()) history.replaceState(OPENED, '', location.href)
}

/** Which task is open, kept in step with the address so the browser's Back button closes it. */
export function useOpenTask() {
  const [resumeClose] = useState(resumedClose)
  const [id, setId] = useState(() => resumeClose ? null : taskFromHash(location.hash))
  // Going back takes a moment. A task opened meanwhile waits, or it would be the one closed.
  const leaving = useRef(false)
  const waiting = useRef<string | null>(null)

  const open = useCallback((next: string) => {
    if (leaving.current) {
      waiting.current = next
      return
    }
    if (taskFromHash(location.hash)) history.replaceState(history.state, '', taskHash(next))
    else history.pushState(OPENED, '', taskHash(next))
    setId(next)
  }, [])

  const close = useCallback(() => {
    if (leaving.current) return
    setId(null)
    if (!taskFromHash(location.hash)) return
    if (history.state?.strideTask) {
      leaving.current = true
      history.replaceState({ ...history.state, strideClosing: true }, '', location.href)
      history.back()
    } else {
      history.replaceState(null, '', location.pathname + location.search)
    }
  }, [])

  useEffect(() => {
    const onPopState = () => {
      leaving.current = false
      // Forward deliberately opens the task again, even if Close marked its entry.
      clearClosing()
      // Titles and descriptions save when they lose focus. Focus already back on the board stays.
      const active = document.activeElement
      if (active instanceof HTMLElement && active.closest('[role="dialog"]')) active.blur()
      setId(taskFromHash(location.hash))
      const next = waiting.current
      waiting.current = null
      if (next) open(next)
    }
    window.addEventListener('popstate', onPopState)
    if (resumeClose && closing() && !leaving.current) {
      leaving.current = true
      history.back()
    } else if (!resumeClose) clearClosing()
    return () => window.removeEventListener('popstate', onPopState)
  }, [open, resumeClose])

  return [id, open, close] as const
}
