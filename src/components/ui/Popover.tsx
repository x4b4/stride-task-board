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

  // A menu inside a scrolling drawer must fit its visible area, not just the window.
  useLayoutEffect(() => {
    const anchor = ref.current
    const panel = panelRef.current
    if (!open || !anchor || !panel) return
    const clippers: HTMLElement[] = []
    for (let parent = anchor.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
      if (/^(auto|scroll|hidden|clip)$/.test(getComputedStyle(parent).overflowY)) clippers.push(parent)
    }
    const viewport = window.visualViewport
    let classMax = parseFloat(getComputedStyle(panel).maxHeight)
    const fit = () => {
      const rect = anchor.getBoundingClientRect()
      const over = rect.left + (align === 'start' ? panel.offsetWidth : 0) - (document.documentElement.clientWidth - 12)
      if (align === 'start') panel.style.left = over > 0 ? `${-Math.min(over, rect.left - 12)}px` : ''
      let top = viewport?.offsetTop ?? 0
      let bottom = top + (viewport?.height ?? document.documentElement.clientHeight)
      for (const clip of clippers) {
        const edge = clip.getBoundingClientRect().top + clip.clientTop
        top = Math.max(top, edge)
        bottom = Math.min(bottom, edge + clip.clientHeight)
      }
      const above = Math.max(0, Math.floor(rect.top - top - 10))
      const below = Math.max(0, Math.floor(bottom - rect.bottom - 10))
      const natural = Math.min(panel.scrollHeight + panel.offsetHeight - panel.clientHeight, Number.isFinite(classMax) ? classMax : Infinity)
      const placement = side === 'bottom'
        ? below >= natural || below >= above ? 'bottom' : 'top'
        : above >= natural || above >= below ? 'top' : 'bottom'
      let available = placement === 'bottom' ? below : above
      // A very short drawer may not have room for even one full option on either side.
      // Use its visible area in that case, even if the menu overlaps its trigger.
      const overlap = available < Math.min(64, natural) && bottom - top - 8 > available
      if (overlap) available = Math.floor(bottom - top - 8)
      panel.style.top = overlap ? `${top + 4 - rect.top}px` : placement === 'bottom' ? '100%' : 'auto'
      panel.style.bottom = !overlap && placement === 'top' ? '100%' : 'auto'
      panel.style.marginTop = !overlap && placement === 'bottom' ? '6px' : '0'
      panel.style.marginBottom = !overlap && placement === 'top' ? '6px' : '0'
      panel.style.maxHeight = `${Math.min(available, Number.isFinite(classMax) ? classMax : Infinity)}px`
      panel.style.overflowY = natural > available ? 'auto' : ''
    }
    const onResize = () => {
      const scroll = panel.scrollTop
      panel.style.maxHeight = ''
      classMax = parseFloat(getComputedStyle(panel).maxHeight)
      fit()
      panel.scrollTop = scroll
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(anchor)
    observer.observe(panel)
    for (const clip of clippers) observer.observe(clip)
    window.addEventListener('scroll', fit, true)
    window.addEventListener('resize', onResize)
    viewport?.addEventListener('resize', onResize)
    viewport?.addEventListener('scroll', fit)
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', fit, true)
      window.removeEventListener('resize', onResize)
      viewport?.removeEventListener('resize', onResize)
      viewport?.removeEventListener('scroll', fit)
    }
  }, [open, align, side])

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
