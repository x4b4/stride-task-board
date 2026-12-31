import { useRef, type MouseEvent } from 'react'

/** Escape can cancel a drag while the pointer remains held. Its eventual
 * release may click the item after the sensor stops suppressing clicks.
 * Only swallow that item's click; a new press or keyboard click is intentional. */
export function useCancelledDragClick(marker: 'data-task' | 'data-row' | 'data-calendar-drag') {
  const cancelled = useRef<string | null>(null)
  return {
    cancel: (id: string) => { cancelled.current = id },
    capture: {
      onPointerDownCapture: () => { cancelled.current = null },
      onClickCapture: (event: MouseEvent<HTMLElement>) => {
        if (event.detail === 0 || cancelled.current === null || !(event.target instanceof Element)) return
        const target = event.target.closest(`[${marker}]`)?.getAttribute(marker)
        if (target !== cancelled.current) return
        cancelled.current = null
        event.preventDefault()
        event.stopPropagation()
      },
    },
  }
}
