import { useCallback, useEffect, useRef, useState } from 'react'
import { taskFromHash, taskHash } from '../lib/taskLink'

/** Marks history entries added here, so closing knows whether there is a board to go back to. */
const OPENED = { strideTask: true }

/** Which task is open, kept in step with the address so the browser's Back button closes it. */
export function useOpenTask() {
  const [id, setId] = useState(() => taskFromHash(location.hash))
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
      history.back()
    } else {
      history.replaceState(null, '', location.pathname + location.search)
    }
  }, [])

  useEffect(() => {
    const onPopState = () => {
      leaving.current = false
      // Titles and descriptions save when they lose focus. Focus already back on the board stays.
      const active = document.activeElement
      if (active instanceof HTMLElement && active.closest('[role="dialog"]')) active.blur()
      setId(taskFromHash(location.hash))
      const next = waiting.current
      waiting.current = null
      if (next) open(next)
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [open])

  return [id, open, close] as const
}
