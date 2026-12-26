import { useSyncExternalStore } from 'react'

/** Whether the demo board's last save failed: the browser blocks storage, or it's full. */
let unsaved = false
const listeners = new Set<() => void>()

export function setUnsaved(next: boolean) {
  if (next === unsaved) return
  unsaved = next
  listeners.forEach((tell) => tell())
}

const subscribe = (tell: () => void) => {
  listeners.add(tell)
  return () => void listeners.delete(tell)
}

export const isUnsaved = () => unsaved
export const useUnsaved = () => useSyncExternalStore(subscribe, isUnsaved)
