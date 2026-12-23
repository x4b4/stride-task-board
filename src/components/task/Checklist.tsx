import { Check, Pencil, Plus, X } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import type { ChecklistItem } from '../../lib/checklist'
import { cn } from '../../lib/cn'

export function Checklist({ items, onChange }: { items: ChecklistItem[]; onChange: (items: ChecklistItem[]) => boolean }) {
  const [draft, setDraft] = useState('')
  const [editing, setEditing] = useState<{ index: number; original: string; draft: string } | null>(null)
  const editButtons = useRef(new Map<number, HTMLButtonElement>())
  const returnFocus = useRef<number | null>(null)
  const activeEdit = editing && items[editing.index]?.text === editing.original ? editing : null
  if (editing && !activeEdit) setEditing(null)
  useLayoutEffect(() => {
    if (!activeEdit && returnFocus.current !== null) {
      editButtons.current.get(returnFocus.current)?.focus()
      returnFocus.current = null
    }
  }, [activeEdit])
  const inputRef = useRef<HTMLInputElement>(null)
  const done = items.filter((i) => i.done).length

  const add = () => {
    const text = draft.replace(/\s+/g, ' ').trim()
    if (!text) return
    if (onChange([...items, { text, done: false }])) setDraft('')
  }

  const finishEdit = () => {
    if (!activeEdit) return
    returnFocus.current = activeEdit.index
    setEditing(null)
  }
  const saveEdit = () => {
    if (!activeEdit) return
    if (activeEdit.draft === activeEdit.original) return finishEdit()
    const text = activeEdit.draft.replace(/\s+/g, ' ').trim()
    if (!text) return
    if (text === activeEdit.original || onChange(items.map((item, i) => i === activeEdit.index ? { ...item, text } : item))) {
      finishEdit()
    }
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
                {activeEdit?.index === i ? (
                  <div className="flex min-h-9 min-w-0 flex-1 items-center gap-1 px-1.5 py-1">
                    <input
                      autoFocus
                      aria-label="Edit checklist item"
                      value={activeEdit.draft}
                      maxLength={Math.max(200, activeEdit.original.length)}
                      onChange={(e) => setEditing({ ...activeEdit, draft: e.target.value })}
                      onKeyDown={(e) => {
                        if (e.nativeEvent.isComposing) return
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          saveEdit()
                        } else if (e.key === 'Escape') {
                          e.stopPropagation()
                          finishEdit()
                        }
                      }}
                      className="min-w-0 flex-1 rounded-md border border-line bg-surface px-2 py-1.5 text-[14px]"
                    />
                    <button type="button" aria-label="Save checklist item" title="Save" onClick={saveEdit} disabled={!activeEdit.draft.trim()} className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-success hover:bg-surface-2 disabled:opacity-40">
                      <Check className="size-4" aria-hidden />
                    </button>
                    <button type="button" aria-label="Cancel checklist edit" title="Cancel" onClick={finishEdit} className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-ink-3 hover:bg-surface-2">
                      <X className="size-4" aria-hidden />
                    </button>
                  </div>
                ) : (
                  <>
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
                      ref={(el) => { if (el) editButtons.current.set(i, el); else editButtons.current.delete(i) }}
                      aria-label={`Edit “${item.text}”`}
                      title="Edit"
                      disabled={!!activeEdit}
                      onClick={() => setEditing({ index: i, original: item.text, draft: item.text })}
                      className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-ink-3 opacity-0 group-hover:opacity-100 hover:text-ink focus:opacity-100 pointer-coarse:opacity-100 disabled:opacity-30"
                    >
                      <Pencil className="size-3.5" aria-hidden />
                    </button>
                    <button
                      type="button"
                      disabled={!!activeEdit}
                      aria-label={`Remove “${item.text}”`}
                      onClick={() => {
                        if (onChange(items.filter((_, j) => j !== i))) inputRef.current?.focus()
                      }}
                      className="mr-1 inline-flex size-7 shrink-0 items-center justify-center rounded-lg text-ink-3 opacity-0 group-hover:opacity-100 hover:text-danger focus-visible:opacity-100 pointer-coarse:opacity-100 disabled:opacity-30"
                    >
                      <X className="size-3.5" />
                    </button>
                  </>
                )}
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
