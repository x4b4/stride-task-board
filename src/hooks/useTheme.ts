import { useCallback, useSyncExternalStore } from 'react'

type Theme = 'light' | 'dark'
const KEY = 'stride-theme'

const subscribe = (cb: () => void) => {
  const observer = new MutationObserver(cb)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  return () => observer.disconnect()
}
const getTheme = (): Theme => (document.documentElement.classList.contains('dark') ? 'dark' : 'light')

/** The initial theme is applied by an inline script in index.html to avoid a flash. */
export function useTheme() {
  const theme = useSyncExternalStore(subscribe, getTheme)
  const toggle = useCallback(() => {
    const next: Theme = getTheme() === 'dark' ? 'light' : 'dark'
    document.documentElement.classList.toggle('dark', next === 'dark')
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', next === 'dark' ? '#111113' : '#F7F7F8')
    try {
      localStorage.setItem(KEY, next)
    } catch {
      /* private mode — theme just won't persist */
    }
  }, [])
  return { theme, toggle }
}
