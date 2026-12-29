import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '../../lib/cn'
import { Button } from './Button'

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select, [tabindex]:not([tabindex="-1"])'

/** Close on Escape, keep Tab inside, lock body scroll, and restore focus to the opener on close. */
function useOverlayBehaviour(onClose: () => void, returnFocus?: HTMLElement) {
  const ref = useRef<HTMLDivElement>(null)
  // Read before an autoFocus field inside takes focus.
  const [opener] = useState(() => returnFocus ?? (document.activeElement as HTMLElement | null))
  const onCloseRef = useRef(onClose)
  useLayoutEffect(() => {
    onCloseRef.current = onClose
  })
  // A newly mounted panel is already visible before a passive effect runs.
  // Register its keys at commit, so Escape and Tab work from the first frame.
  useLayoutEffect(() => {
    const panel = ref.current
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onCloseRef.current()
      } else if (e.key === 'Tab' && panel) {
        const items = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null)
        const first = items[0]
        const last = items.at(-1)
        const at = document.activeElement
        if (!first || !last) return
        if (!panel.contains(at) || (e.shiftKey && (at === first || at === panel))) {
          e.preventDefault()
          ;(e.shiftKey ? last : first).focus()
        } else if (!e.shiftKey && at === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])
  useEffect(() => {
    const panel = ref.current
    // autoFocus fields have already taken focus by now; otherwise focus the panel itself.
    if (panel && !panel.contains(document.activeElement)) panel.focus({ preventScroll: true })
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = overflow
      // Another overlay may have opened in this one's place, such as the next task in Focus.
      if (opener?.isConnected && !panel?.contains(opener) && !document.activeElement?.closest('[role="dialog"]')) opener.focus()
    }
  }, [opener])
  return ref
}

export function Modal({ onClose, children, label, className, returnFocus }: { onClose: () => void; children: ReactNode; label: string; className?: string; returnFocus?: HTMLElement }) {
  const ref = useOverlayBehaviour(onClose, returnFocus)
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-3 pt-[8vh] sm:p-4 sm:pt-[12vh]">
      <div className="animate-fade-in fixed inset-0 bg-[#0a1230]/45" onClick={onClose} />
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={cn('animate-pop-in relative w-full max-w-[560px] rounded-2xl bg-surface shadow-overlay outline-none', className)}
      >
        {children}
      </div>
    </div>,
    document.body,
  )
}

export function Drawer({ onClose, children, label }: { onClose: () => void; children: ReactNode; label: string }) {
  const ref = useOverlayBehaviour(onClose)
  return createPortal(
    <div className="fixed inset-0 z-40">
      <div className="animate-fade-in absolute inset-0 bg-[#0a1230]/35" onClick={onClose} />
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="animate-slide-in-right absolute inset-y-0 right-0 flex w-full max-w-[560px] flex-col bg-surface shadow-overlay outline-none sm:inset-y-2 sm:right-2 sm:rounded-2xl"
      >
        {children}
      </div>
    </div>,
    document.body,
  )
}

/** Covers the whole page, always in dark colors. */
export function FullScreen({ onClose, children, label }: { onClose: () => void; children: ReactNode; label: string }) {
  const ref = useOverlayBehaviour(onClose)
  return createPortal(
    <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label} className="dark animate-fade-in scrollbar-thin fixed inset-0 z-50 flex overflow-y-auto bg-canvas text-ink outline-none">
      {children}
    </div>,
    document.body,
  )
}

export function ConfirmDialog({ title, children, confirmLabel, onConfirm, onClose }: { title: string; children: ReactNode; confirmLabel: string; onConfirm: () => void; onClose: () => void }) {
  return (
    <Modal onClose={onClose} label={title} className="max-w-[400px]">
      <div className="p-5">
        <h2 className="font-display text-[18px] font-bold tracking-[-0.01em]">{title}</h2>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-2">{children}</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" autoFocus onClick={onClose}>
            Cancel
          </Button>
          <Button variant="danger" onClick={() => (onClose(), onConfirm())}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
