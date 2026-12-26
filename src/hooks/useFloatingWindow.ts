import { useCallback, useEffect, useState } from 'react'

/** Chrome and Edge on a computer can keep a small page on top of other windows. */
interface PictureInPicture {
  requestWindow: (size: { width: number; height: number }) => Promise<Window>
}
const maker = () => (window as { documentPictureInPicture?: PictureInPicture }).documentPictureInPicture

/** A new window starts blank, so give it the app's styles and Focus's dark colors. */
function dress(win: Window) {
  const { document: page } = win
  page.documentElement.lang = document.documentElement.lang
  page.documentElement.className = 'dark'
  for (const el of document.querySelectorAll<HTMLElement>('link[rel="stylesheet"], style')) {
    const copy = page.importNode(el, true)
    if (el instanceof HTMLLinkElement) (copy as HTMLLinkElement).href = el.href
    page.head.append(copy)
  }
}

/** One small window that stays on top. `open` is missing where the browser can't do that. */
export function useFloatingWindow() {
  const [win, setWin] = useState<Window | null>(null)
  const close = useCallback(() => win?.close(), [win])
  useEffect(() => {
    if (!win) return
    const closed = () => setWin(null)
    win.addEventListener('pagehide', closed)
    return () => {
      win.removeEventListener('pagehide', closed)
      win.close()
    }
  }, [win])
  const open = useCallback(async (title: string, size: { width: number; height: number }) => {
    const next = await maker()!.requestWindow(size)
    next.document.title = title
    dress(next)
    setWin(next)
  }, [])
  return { win, close, open: maker() ? open : undefined }
}
