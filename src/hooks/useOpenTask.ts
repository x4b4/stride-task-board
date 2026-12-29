import { useCallback, useEffect, useRef, useState } from 'react'
import { taskFromHash, taskHash } from '../lib/taskLink'

/** Marks history entries added here, so closing knows whether there is a board to go back to. */
const OPENED = { strideTask: true }

// Reload may capture the old task address before Back finishes. Keep the
// history marker, plus a short-lived per-tab fallback in case the reload gets
// the old URL but the board entry's state. No board data is stored here.
const CLOSE_KEY = 'stride-recent-task-close'
const CLOSE_WINDOW_MS = 60_000
const closing = () => history.state?.strideClosing === true && !!taskFromHash(location.hash)
const rememberClose = (hash: string | null) => {
  try {
    if (hash && hash.length <= 512) sessionStorage.setItem(CLOSE_KEY, JSON.stringify([hash, Date.now()]))
    else sessionStorage.removeItem(CLOSE_KEY)
  } catch {
    // Keep the history recovery when session storage is unavailable.
  }
}
const recentClose = (hash: string) => {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(CLOSE_KEY) ?? 'null')
    const age = Array.isArray(value) && typeof value[1] === 'number' ? Date.now() - value[1] : Infinity
    return Array.isArray(value) && value.length === 2 && value[0] === hash && hash.length <= 512 && age >= 0 && age <= CLOSE_WINDOW_MS
  } catch {
    return false
  }
}
const resumedClose = () =>
  (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'reload' &&
  (closing() || (!!taskFromHash(location.hash) && recentClose(location.hash)))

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
    rememberClose(null)
    if (taskFromHash(location.hash)) history.replaceState(history.state, '', taskHash(next))
    else history.pushState(OPENED, '', taskHash(next))
    setId(next)
  }, [])

  const close = useCallback(() => {
    if (leaving.current) return
    setId(null)
    if (!taskFromHash(location.hash)) return
    if (history.state?.strideTask) {
      rememberClose(location.hash)
      leaving.current = true
      history.replaceState({ ...history.state, strideClosing: true }, '', location.href)
      history.back()
    } else {
      rememberClose(null)
      history.replaceState(null, '', location.pathname + location.search)
    }
  }, [])

  useEffect(() => {
    const onPopState = () => {
      leaving.current = false
      // Forward deliberately opens the task again, even if Close marked its entry.
      if (taskFromHash(location.hash)) rememberClose(null)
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
    if (resumeClose && !leaving.current) {
      if (taskFromHash(location.hash) && history.state?.strideTask) {
        leaving.current = true
        history.back()
      } else {
        // Back already spent the task entry; only its stale address survived.
        if (taskFromHash(location.hash)) history.replaceState(null, '', location.pathname + location.search)
        rememberClose(null)
      }
    } else if (!resumeClose && !leaving.current) {
      clearClosing()
      rememberClose(null)
    }
    return () => window.removeEventListener('popstate', onPopState)
  }, [open, resumeClose])

  return [id, open, close] as const
}
