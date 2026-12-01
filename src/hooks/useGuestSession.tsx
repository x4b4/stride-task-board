import type { User } from '@supabase/supabase-js'
import { useQueryClient } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { seedWorkspace } from '../lib/api'
import { supabase } from '../lib/supabase'

type SessionState =
  | { status: 'loading' }
  | { status: 'ready'; user: User }
  | { status: 'error'; message: string }

interface GuestSession {
  state: SessionState
  retry: () => void
  /** Sign out and start a brand-new guest — handy for checking data isolation. */
  startNewGuest: () => Promise<void>
}

const GuestSessionContext = createContext<GuestSession | null>(null)

// Module-level so React StrictMode's double effect can't create two guest users.
let bootstrap: Promise<User> | null = null

async function ensureGuest(): Promise<User> {
  const { data, error } = await supabase.auth.getSession()
  if (error) throw error
  if (data.session?.user) return data.session.user

  const signIn = await supabase.auth.signInAnonymously()
  if (signIn.error) throw signIn.error
  const user = signIn.data.user
  if (!user) throw new Error('Supabase returned no user for the guest session.')

  // Give new guests a starter board. Non-fatal: an empty board is still usable.
  try {
    await seedWorkspace()
  } catch (e) {
    console.warn('Could not seed starter workspace', e)
  }
  return user
}

function describe(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error)
  if (/anonymous sign-ins are disabled/i.test(message)) {
    return 'Anonymous sign-ins are disabled for this Supabase project. Enable them under Authentication → Sign In / Providers.'
  }
  if (/fetch|network/i.test(message)) return 'Can’t reach Supabase. Check your connection and try again.'
  if (/rate limit/i.test(message)) return 'Too many new guest sessions from this network. Please wait a few minutes.'
  return message
}

export function GuestSessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [state, setState] = useState<SessionState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    bootstrap ??= ensureGuest()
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
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== 'SIGNED_IN' || !session?.user) return
      const user = session.user
      setState((s) => (s.status === 'ready' && s.user.id !== user.id ? { status: 'ready', user } : s))
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const retry = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((n) => n + 1)
  }, [])

  const startNewGuest = useCallback(async () => {
    setState({ status: 'loading' })
    await supabase.auth.signOut()
    queryClient.clear()
    bootstrap = null
    setAttempt((n) => n + 1)
  }, [queryClient])

  return (
    <GuestSessionContext.Provider value={{ state, retry, startNewGuest }}>{children}</GuestSessionContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useGuestSession(): GuestSession {
  const ctx = useContext(GuestSessionContext)
  if (!ctx) throw new Error('useGuestSession must be used inside <GuestSessionProvider>')
  return ctx
}

/** Convenience for components rendered only once the session is ready. */
// eslint-disable-next-line react-refresh/only-export-components
export function useUser(): User {
  const { state } = useGuestSession()
  if (state.status !== 'ready') throw new Error('useUser called before the guest session was ready')
  return state.user
}
