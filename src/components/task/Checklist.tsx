import { Check, Plus, X } from 'lucide-react'
import { useRef, useState } from 'react'
import type { ChecklistItem } from '../../lib/checklist'
import { cn } from '../../lib/cn'

export function Checklist({ items, onChange }: { items: ChecklistItem[]; onChange: (items: ChecklistItem[]) => void }) {
  const [draft, setDraft] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const done = items.filter((i) => i.done).length

  const add = () => {
    const text = draft.replace(/\s+/g, ' ').trim()
    if (!text) return
    onChange([...items, { text, done: false }])
    setDraft('')
  }

  return (
    <section aria-label="Checklist" className="mt-2 px-5">
      {items.length > 0 && (
        <>
          <div className="mb-1 flex items-center gap-3">
            <h3 className="font-display text-[16px] font-bold">Checklist</h3>
            <span className="text-[13px] text-ink-3 tabular">
              {done} of {items.length}
            </span>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2" aria-hidden>
              <div className="h-full rounded-full bg-success transition-[width] duration-300" style={{ width: `${(done / items.length) * 100}%` }} />
            </div>
          </div>
          <ul>
            {items.map((item, i) => (
              <li key={i} className="group flex items-center gap-1 rounded-lg hover:bg-surface-2/60">
                <label className="flex min-h-9 min-w-0 flex-1 cursor-pointer items-center gap-2.5 px-1.5 py-1">
                  <input
                    type="checkbox"
                    checked={item.done}
                    onChange={() => onChange(items.map((x, j) => (j === i ? { ...x, done: !x.done } : x)))}
                    className="peer sr-only"
                  />
                  <span
                    aria-hidden
                    className={cn(
                      'inline-flex size-[18px] shrink-0 items-center justify-center rounded-[5px] border-[1.5px] text-white transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent',
                      item.done ? 'border-accent bg-accent' : 'border-ink-3',
                    )}
                  >
                    {item.done && <Check className="size-3" strokeWidth={3} />}
                  </span>
                  <span className={cn('min-w-0 text-[14px] break-words', item.done && 'text-ink-3 line-through decoration-ink-3/40')}>{item.text}</span>
                </label>
                <button
                  type="button"
                  aria-label={`Remove “${item.text}”`}
                  onClick={() => {
                    onChange(items.filter((_, j) => j !== i))
                    inputRef.current?.focus()
                  }}
                  className="mr-1 inline-flex size-7 shrink-0 items-center justify-center rounded-lg text-ink-3 opacity-0 group-hover:opacity-100 hover:text-danger focus-visible:opacity-100 pointer-coarse:opacity-100"
                >
                  <X className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="flex min-h-9 items-center gap-2.5 px-1.5">
        <Plus className="size-[18px] shrink-0 text-ink-3" aria-hidden />
        <input
          ref={inputRef}
          value={draft}
          maxLength={200}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={add}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              e.preventDefault()
              add()
            } else if (e.key === 'Escape' && draft) {
              e.stopPropagation()
              setDraft('')
            }
          }}
          placeholder={items.length ? 'Add another item' : 'Add a checklist item'}
          aria-label="New checklist item"
          className="w-full bg-transparent text-[14px] outline-none placeholder:text-ink-3"
        />
      </div>
    </section>
  )
}
