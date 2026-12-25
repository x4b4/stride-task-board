import { ArrowDown, ArrowUp, ArrowUpRight, Check, Pencil, Plus, X } from 'lucide-react'
import { useLayoutEffect, useRef, useState, type ClipboardEvent } from 'react'
import { toast } from 'sonner'
import { checklistMoveTarget, parsePastedChecklist, swapChecklistItems, type ChecklistItem } from '../../lib/checklist'
import { cn } from '../../lib/cn'
import { LinkedText } from '../ui/LinkedText'

interface ChecklistProps {
  items: ChecklistItem[]
  onChange: (items: ChecklistItem[]) => boolean
  /** Moves a step out of the list, into a task of its own. */
  onMakeTask: (index: number) => Promise<void>
}

export function Checklist({ items, onChange, onMakeTask }: ChecklistProps) {
  const [making, setMaking] = useState(false)
  const [draft, setDraft] = useState('')
  const [hideDone, setHideDone] = useState(false)
  const [reordering, setReordering] = useState(false)
  const orderButton = useRef<HTMLButtonElement>(null)
  const moveButtons = useRef(new Map<string, HTMLButtonElement>())
  const moveFocus = useRef<{ index: number; direction: -1 | 1 } | null>(null)
  const checkboxRefs = useRef(new Map<number, HTMLInputElement>())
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
  useLayoutEffect(() => {
    const target = moveFocus.current
    if (!target) return
    moveFocus.current = null
    const preferred = moveButtons.current.get(`${target.index}:${target.direction}`)
    const alternate = moveButtons.current.get(`${target.index}:${-target.direction}`)
    ;(preferred && !preferred.disabled ? preferred : alternate && !alternate.disabled ? alternate : orderButton.current)?.focus()
  }, [items])
  const inputRef = useRef<HTMLInputElement>(null)
  const done = items.filter((i) => i.done).length
  if (!done && hideDone) setHideDone(false)
  if (items.length < 2 && reordering) setReordering(false)

  const add = () => {
    const text = draft.replace(/\s+/g, ' ').trim()
    if (!text) return
    if (onChange([...items, { text, done: false }])) setDraft('')
  }

  const paste = (event: ClipboardEvent<HTMLInputElement>) => {
    const text = event.clipboardData.getData('text/plain')
    if (text.split(/\r\n?|\n/).filter((line) => line.trim()).length < 2) return
    event.preventDefault()
    const input = event.currentTarget
    // Treat a selection just like a normal paste. Keep the draft if saving fails.
    const combined = draft.slice(0, input.selectionStart ?? draft.length) + text + draft.slice(input.selectionEnd ?? draft.length)
    const steps = parsePastedChecklist(combined)
    if (steps.some((step) => step.text.length > 200)) {
      toast.error('A checklist item is too long', { description: 'Use 200 characters or fewer per step.' })
      return
    }
    if (steps.length > 0 && onChange([...items, ...steps])) setDraft('')
  }

  const toggleItem = (i: number, input: HTMLInputElement) => {
    const next = items.map((x, j) => j === i ? { ...x, done: !x.done } : x)
    if (!onChange(next)) return
    // Checking a visible item while hiding completed steps removes its row.
    // Move keyboard focus to a surviving row or the add-item field.
    if (hideDone && next[i]?.done && input === document.activeElement) {
      const following = next.findIndex((item, j) => j > i && !item.done)
      const preceding = next.reduce((last, item, j) => j < i && !item.done ? j : last, -1)
      const target = checkboxRefs.current.get(following >= 0 ? following : preceding) ?? inputRef.current
      target?.focus()
    }
  }

  const move = (index: number, direction: -1 | 1) => {
    const to = checklistMoveTarget(items, index, direction, hideDone)
    if (to !== index && onChange(swapChecklistItems(items, index, to))) {
      moveFocus.current = { index: to, direction }
    }
  }

  const makeTask = async (index: number, button: HTMLButtonElement) => {
    setMaking(true)
    await onMakeTask(index)
    // The next step takes over this button, so a double click or a held Enter mustn't turn that into a task too.
    setTimeout(() => setMaking(false), 400)
    setTimeout(() => {
      const focused = document.activeElement
      if (focused === button || focused === document.body) (checkboxRefs.current.get(index) ?? checkboxRefs.current.get(index - 1) ?? inputRef.current)?.focus()
    })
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
          <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 className="font-display text-[16px] font-bold">Checklist</h3>
            <span className="text-[13px] text-ink-3 tabular">
              {done} of {items.length}
            </span>
            <div className="h-1.5 min-w-3 flex-1 overflow-hidden rounded-full bg-surface-2" aria-hidden>
              <div className="h-full rounded-full bg-success transition-[width] duration-300" style={{ width: `${(done / items.length) * 100}%` }} />
            </div>
            {items.length > 1 && (
              <button type="button" ref={orderButton} aria-label="Reorder checklist" aria-pressed={reordering} disabled={!!activeEdit}
                onClick={() => setReordering((active) => !active)}
                className={cn('min-h-9 shrink-0 whitespace-nowrap rounded-lg px-2 text-[12.5px] font-medium text-ink-2 hover:bg-surface-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-40 pointer-coarse:min-h-11', reordering && 'bg-accent-soft text-accent-ink')}>
                Reorder
              </button>
            )}
            {done > 0 && (
              <button type="button" disabled={!!activeEdit} onClick={() => setHideDone((hide) => !hide)}
                className="min-h-9 shrink-0 whitespace-nowrap rounded-lg px-2 text-[12.5px] font-medium text-ink-2 hover:bg-surface-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-40">
                {hideDone ? 'Show done' : 'Hide done'}
              </button>
            )}
          </div>
          <ul>
            {items.map((item, i) => hideDone && item.done ? null : (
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
                        ref={(el) => { if (el) checkboxRefs.current.set(i, el); else checkboxRefs.current.delete(i) }}
                        onChange={(e) => toggleItem(i, e.currentTarget)}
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
                      <span className={cn('min-w-0 text-[14px] break-words', item.done && 'text-ink-3 line-through decoration-ink-3/40')}><LinkedText text={item.text} /></span>
                    </label>
                    {reordering ? ([-1, 1] as const).map((direction) => {
                      const Icon = direction === -1 ? ArrowUp : ArrowDown
                      const key = `${i}:${direction}`
                      const action = direction === -1 ? 'Move up' : 'Move down'
                      return (
                        <button key={direction} type="button" title={action} aria-label={`${action} “${item.text}”`}
                          ref={(el) => { if (el) moveButtons.current.set(key, el); else moveButtons.current.delete(key) }}
                          disabled={checklistMoveTarget(items, i, direction, hideDone) === i}
                          onClick={() => move(i, direction)}
                          className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-ink-3 hover:bg-surface-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-25 pointer-coarse:size-11">
                          <Icon className="size-4" aria-hidden />
                        </button>
                      )
                    }) : <>
                      {!item.done && (
                        <button
                          type="button"
                          aria-label={`Make “${item.text}” its own task`}
                          title="Make it a task"
                          disabled={!!activeEdit || making}
                          onClick={(e) => void makeTask(i, e.currentTarget)}
                          className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-ink-3 opacity-0 group-hover:opacity-100 hover:text-ink focus:opacity-100 pointer-coarse:opacity-100 disabled:opacity-30"
                        >
                          <ArrowUpRight className="size-4" aria-hidden />
                        </button>
                      )}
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
                    </>}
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
          onPaste={paste}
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
          placeholder="Add or paste steps"
          aria-label="New checklist item"
          className="w-full bg-transparent text-[14px] outline-none placeholder:text-ink-3"
        />
      </div>
    </section>
  )
}
