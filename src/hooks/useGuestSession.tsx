import { useQueryClient } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import * as api from '../lib/api'
import type { GuestUser } from '../lib/api'
import { clearFocusSession } from '../lib/focusTimer'

type SessionState =
  | { status: 'loading' }
  | { status: 'ready'; user: GuestUser }
  | { status: 'error'; message: string }

interface GuestSession {
  state: SessionState
  retry: () => void
  /** Leave this workspace and start over with a fresh sample board. */
  startNewGuest: (afterReset?: () => void) => Promise<boolean>
  /** Read the board again after it was swapped for another. */
  reload: () => void
}

const GuestSessionContext = createContext<GuestSession | null>(null)

// Module-level so React StrictMode's double effect can't create two guest users.
let bootstrap: Promise<GuestUser> | null = null

function describe(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error)
  if (/anonymous sign-ins are disabled/i.test(message)) {
    return 'Anonymous sign-ins are disabled for this Supabase project. Enable them under Authentication → Sign In / Providers.'
  }
  if (/fetch|network|import/i.test(message)) return 'The server can’t be reached. Check your connection and try again.'
  if (/rate limit/i.test(message)) return 'Too many new guest sessions from this network. Please wait a few minutes.'
  return message
}

export function GuestSessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [state, setState] = useState<SessionState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    bootstrap ??= api.ensureGuest()
    bootstrap.then(
      (user) => !cancelled && setState({ status: 'ready', user }),
      (error) => {
        bootstrap = null
        if (!cancelled) setState({ status: 'error', message: describe(error) })
      },
    )
    return () => {
      cancelled = true
    }
  }, [attempt])

  // Follow a session switch made in another tab. Only once bootstrapped: during
  // first sign-in, SIGNED_IN fires before the starter workspace is seeded, and
  // treating it as "ready" would load an empty team/label list.
  useEffect(
    () => api.onGuestChange((user) => setState((s) => (s.status === 'ready' && s.user.id !== user.id ? { status: 'ready', user } : s))),
    [],
  )

  const retry = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((n) => n + 1)
  }, [])

  const reload = useCallback(() => {
    queryClient.clear()
    bootstrap = null
    retry()
  }, [queryClient, retry])

  const startNewGuest = useCallback(async (afterReset?: () => void) => {
    setState({ status: 'loading' })
    try {
      await api.resetGuest()
    } catch (error) {
      setState({ status: 'error', message: describe(error) })
      return false
    }
    clearFocusSession()
    afterReset?.()
    reload()
    return true
  }, [reload])

  return (
    <GuestSessionContext.Provider value={{ state, retry, startNewGuest, reload }}>{children}</GuestSessionContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useGuestSession(): GuestSession {
  const ctx = useContext(GuestSessionContext)
  if (!ctx) throw new Error('useGuestSession must be used inside <GuestSessionProvider>')
  return ctx
}
