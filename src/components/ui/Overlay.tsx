import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '../../lib/cn'

/** Close on Escape, lock body scroll, and restore focus to the opener on close. */
function useOverlayBehaviour(onClose: () => void) {
  const onCloseRef = useRef(onClose)
  useLayoutEffect(() => {
    onCloseRef.current = onClose
  })
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onCloseRef.current()
      }
    }
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      opener?.focus?.()
    }
  }, [])
}

export function Modal({ onClose, children, label, className }: { onClose: () => void; children: ReactNode; label: string; className?: string }) {
  useOverlayBehaviour(onClose)
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-[12vh]">
      <div className="animate-fade-in absolute inset-0 bg-black/30 backdrop-blur-[2px]" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={cn('animate-pop-in relative w-full max-w-[560px] rounded-xl bg-surface shadow-overlay', className)}
      >
        {children}
      </div>
    </div>,
    document.body,
  )
}

export function Drawer({ onClose, children, label }: { onClose: () => void; children: ReactNode; label: string }) {
  useOverlayBehaviour(onClose)
  return createPortal(
    <div className="fixed inset-0 z-40">
      <div className="animate-fade-in absolute inset-0 bg-black/20" onClick={onClose} />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="animate-slide-in-right absolute inset-y-0 right-0 flex w-full max-w-[560px] flex-col bg-surface shadow-overlay sm:inset-y-2 sm:right-2 sm:rounded-xl"
      >
        {children}
      </aside>
    </div>,
    document.body,
  )
}
