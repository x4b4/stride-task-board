import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '../../lib/cn'

/** Minimal anchored popover: toggles on trigger click, closes on outside click / Escape. */
export function Popover({
  trigger,
  children,
  align = 'start',
  side = 'bottom',
  className,
}: {
  trigger: (props: { open: boolean; toggle: () => void }) => ReactNode
  children: ReactNode | ((close: () => void) => ReactNode)
  align?: 'start' | 'end'
  side?: 'top' | 'bottom'
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    // Capture phase on window so Escape closes only the popover, not the dialog behind it.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      setOpen(false)
      ref.current?.querySelector('button')?.focus()
    }
    // Move focus in, so keyboard users land on the options they just opened.
    panelRef.current?.querySelector<HTMLElement>('button, input')?.focus({ preventScroll: true })
    document.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey, true)
    }
  }, [open])

  // Near the edge of a narrow screen, slide the panel back into view.
  useLayoutEffect(() => {
    const panel = panelRef.current
    if (!open || !panel) return
    const { left } = ref.current!.getBoundingClientRect()
    const over = left + panel.offsetLeft + panel.offsetWidth - (document.documentElement.clientWidth - 12)
    if (align === 'start' && over > 0) panel.style.left = `${-Math.min(over, left - 12)}px`
  }, [open, align])

  const close = () => setOpen(false)
  return (
    <div ref={ref} className="relative">
      {trigger({ open, toggle: () => setOpen((o) => !o) })}
      {open && (
        <div
          ref={panelRef}
          className={cn(
            'animate-pop-in absolute z-30 min-w-[200px] rounded-xl bg-surface p-1.5 shadow-overlay',
            side === 'top' ? 'bottom-full mb-1.5' : 'top-full mt-1.5',
            align === 'end' ? 'right-0' : 'left-0',
            className,
          )}
        >
          {typeof children === 'function' ? children(close) : children}
        </div>
      )}
    </div>
  )
}

export function MenuButton({ icon, onClick, children }: { icon: ReactNode; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[13.5px] whitespace-nowrap text-ink hover:bg-surface-2"
    >
      <span className="text-ink-3">{icon}</span>
      {children}
    </button>
  )
}

/** Menu items that belong together, set apart from the group before by a line. */
export function MenuGroup({ children }: { children: ReactNode }) {
  return <div className="border-line empty:hidden not-first:mt-1 not-first:border-t not-first:pt-1">{children}</div>
}
