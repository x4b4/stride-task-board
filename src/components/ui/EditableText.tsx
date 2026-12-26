import { useEffect, useRef, useState } from 'react'

/** Inline-editable text that saves on blur / Enter and reverts on Escape. */
export function EditableText({
  value,
  onSave,
  onDone,
  autoFocus,
  placeholder,
  multiline,
  required,
  maxLength,
  className,
}: {
  value: string
  /** False when it couldn't be saved, to keep what was typed. */
  onSave: (v: string) => boolean | void
  onDone?: (byKey: boolean) => void
  autoFocus?: boolean
  placeholder: string
  multiline?: boolean
  required?: boolean
  maxLength: number
  className?: string
}) {
  const [draft, setDraft] = useState(value)
  const [savedValue, setSavedValue] = useState(value)
  const ref = useRef<HTMLTextAreaElement>(null)
  const cancelled = useRef(false)
  const byKey = useRef(false)
  // Pick up external changes (e.g. realtime update from another tab).
  if (value !== savedValue) {
    setSavedValue(value)
    setDraft(value)
  }

  // Auto-grow to fit content.
  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = '0px'
    el.style.height = `${el.scrollHeight}px`
  }, [draft])

  useEffect(() => {
    if (!autoFocus) return
    const el = ref.current
    el?.focus({ preventScroll: true })
    el?.setSelectionRange(el.value.length, el.value.length)
  }, [autoFocus])

  const commit = () => {
    const done = () => onDone?.(byKey.current)
    // Escape blurs synchronously, before React has restored the saved draft.
    if (cancelled.current) {
      cancelled.current = false
      return done()
    }
    const next = multiline ? draft.trim() : draft.replace(/\s+/g, ' ').trim()
    if (required && !next) return (setDraft(value), done())
    if (next === value || onSave(next) !== false) done()
  }

  return (
    <textarea
      ref={ref}
      rows={1}
      value={draft}
      maxLength={maxLength}
      placeholder={placeholder}
      aria-label={placeholder}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => (commit(), (byKey.current = false))}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation()
          cancelled.current = byKey.current = true
          setDraft(value)
          e.currentTarget.blur()
        } else if (e.key === 'Enter' && (!multiline || e.metaKey || e.ctrlKey)) {
          e.preventDefault()
          byKey.current = true
          e.currentTarget.blur()
        }
      }}
      className={`-mx-1.5 block w-[calc(100%+12px)] resize-none overflow-hidden rounded-md bg-transparent px-1.5 py-0.5 outline-none placeholder:text-ink-3 hover:bg-surface-2/60 focus:bg-surface-2/60 ${className ?? ''}`}
    />
  )
}
