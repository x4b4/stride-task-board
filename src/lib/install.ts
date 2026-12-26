import { useSyncExternalStore } from 'react'

/** What Chrome and Edge send when Stride can be installed. Other browsers have it in their own menu. */
type InstallEvent = Event & { prompt: () => Promise<unknown> }

let offer: InstallEvent | null = null
const listeners = new Set<() => void>()
const change = (next: InstallEvent | null) => {
  offer = next
  listeners.forEach((tell) => tell())
}

// It can arrive before the board is drawn, so this listens from the start.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    change(e as InstallEvent)
  })
  window.addEventListener('appinstalled', () => change(null))
}

const subscribe = (tell: () => void) => {
  listeners.add(tell)
  return () => void listeners.delete(tell)
}

/** Asks to install Stride, or null when the browser isn't offering. */
export function useInstall(): (() => void) | null {
  const current = useSyncExternalStore(subscribe, () => offer)
  // Each offer works once. The browser sends another if it's turned down.
  return current && (() => {
    change(null)
    void current.prompt()
  })
}
