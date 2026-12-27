import { Bookmark, FileText, ListChecks, Plus, X } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { useCreateLabel, useCreateMember, useCreateTasks, useLabels, useMembers, useTasks } from '../../hooks/queries'
import { countTasks } from '../../lib/bulk'
import { STATUS_META, SWATCHES } from '../../lib/constants'
import { readListFile, toList } from '../../lib/listFile'
import { LIST_TEMPLATES } from '../../lib/listTemplates'
import { MAX_TEMPLATE_NAME, MAX_TEMPLATE_TEXT, MAX_TEMPLATES, readTemplates, removeTemplate, sameName, sameTemplate, saveTemplate, type ListTemplate } from '../../lib/myTemplates'
import { MOD } from '../../lib/platform'
import { sameTitles } from '../../lib/sameTask'
import { MAX_LIST, parseTaskList, statusOf } from '../../lib/taskList'
import { parseTaskTable, type DateOrder } from '../../lib/taskTable'
import type { Status, Task } from '../../lib/types'
import { StatusIcon } from '../ui/Badges'
import { Button, IconButton, Kbd } from '../ui/Button'
import { Modal } from '../ui/Overlay'
import { StatusPicker } from './fields'
import { OnBoard } from './OnBoard'
import { QuickAddMatches } from './QuickAddMatches'

const EXAMPLE = `- Book the venue friday
- Send invitations @ava !high
  - Write the text
  - Check the guest list`

let draft: { text: string; dateOrder?: DateOrder } = { text: '' }

/** Turns a pasted or typed list into tasks, showing what each line becomes before anything is added. */
export function AddListModal({ initialStatus, initialText, shared = false, isolated = false, onClose }: { initialStatus: Status; initialText?: string; /** Opened from a link of tasks, so there's nothing to type. */ shared?: boolean; isolated?: boolean; onClose: () => void }) {
  const { data: members = [] } = useMembers()
  const { data: labels = [] } = useLabels()
  const { data: board = [] } = useTasks()
  const { create, saving } = useCreateTasks()
  const createLabel = useCreateLabel()
  const createMember = useCreateMember()
  const [naming, setNaming] = useState(false)
  const [start] = useState(() => toList(initialText ?? draft.text))
  const [retryDateOrder, setRetryDateOrder] = useState<DateOrder | undefined>(() => initialText === undefined && !shared && !isolated ? draft.dateOrder : undefined)
  const [text, setText] = useState(start.text)
  const [status, setStatus] = useState(initialStatus)
  /** Recognized words to leave in a title, by line. */
  const [keep, setKeep] = useState<Record<string, string[]>>({})
  const [failed, setFailed] = useState(false)
  /** Leaves out the tasks that are on the board already. */
  const [onlyNew, setOnlyNew] = useState(false)
  /** The board as it was before adding, so tasks being added don't count as being there already. */
  const [before, setBefore] = useState<Task[] | null>(null)
  const [fileError, setFileError] = useState('')
  /** How many cards a Trello board had, when that's more than fit. */
  const [cards, setCards] = useState(start.cards)
  const [mine, setMine] = useState(readTemplates)
  const box = useRef<HTMLTextAreaElement>(null)
  const file = useRef<HTMLInputElement>(null)

  const table = useMemo(() => parseTaskTable(text, { members, labels, retryDateOrder }), [text, members, labels, retryDateOrder])
  const { tasks: listed, headings } = useMemo(
    () => (table ? { tasks: table.tasks, headings: [] } : parseTaskList(text, { members, labels, keep, defaultStatus: status })),
    [table, text, members, labels, keep, status],
  )
  const find = useMemo(() => sameTitles(before ?? board), [before, board])
  const same = listed.map((t) => find(t.title, statusOf(t, status)))
  const repeats = same.filter(Boolean).length
  const rows = listed.map((task, i) => ({ task, on: same[i] })).filter((row) => !onlyNew || !row.on)
  const tasks = rows.map((row) => row.task)
  const tooMany = tasks.length > MAX_LIST
  const canSubmit = tasks.length > 0 && !tooMany && !saving && !naming
  const missing = table?.missing ?? { labels: [], people: [] }
  const newNames = [
    missing.labels.length > 0 && `${missing.labels.length} ${missing.labels.length === 1 ? 'label' : 'labels'}`,
    missing.people.length > 0 && `${missing.people.length} ${missing.people.length === 1 ? 'person' : 'people'}`,
  ].filter(Boolean)

  // Closing by accident keeps the list for next time; adding it or cancelling clears it.
  const finish = () => {
    if (!shared && !isolated) draft = { text: '' }
    onClose()
  }
  const dismiss = () => {
    if (saving) return // or a line that couldn't be saved would go unnoticed
    if (!shared && !isolated) draft = { text: text.trim() ? text : '', dateOrder: retryDateOrder }
    onClose()
  }
  const submit = async () => {
    if (!canSubmit) return
    setBefore(board)
    const unsaved = await create(tasks, status)
    if (unsaved.length === 0) return finish()
    // Only what's missing stays, so trying again can't add anything twice.
    setRetryDateOrder(table?.dateOrder)
    setText([...(table ? [table.header] : []), ...unsaved.map((t) => t.source)].join('\n'))
    // The remaining rows were already chosen. A newly saved task may now share their title.
    setOnlyNew(false)
    setBefore(null)
    setFailed(true)
  }
  const addNames = async () => {
    setNaming(true)
    const color = (i: number) => SWATCHES[i % SWATCHES.length].value
    try {
      for (const [i, name] of missing.labels.entries()) await createLabel.mutateAsync({ name, color: color(labels.length + 4 + i) })
      for (const [i, name] of missing.people.entries()) await createMember.mutateAsync({ name, color: color(members.length + i) })
    } catch {
      // The hooks have already said so. What's still missing stays on the button.
    }
    setNaming(false)
    box.current?.focus()
  }
  /** Puts text in the box, turning a Trello board into rows first. */
  const take = (content: string) => {
    const list = toList(content)
    setCards(list.cards)
    setRetryDateOrder(undefined)
    setText(list.text)
    setFailed(false)
  }
  const forget = (template: ListTemplate) => {
    const { templates, removed } = removeTemplate(template.name, template)
    setMine(templates)
    box.current?.focus()
    if (!removed) {
      toast.error('Couldn’t remove template')
      return
    }
    toast(`Removed “${template.name}”`, { action: { label: 'Undo', onClick: () => {
      // Undo must not overwrite a list someone saved under this name after the removal.
      const restored = saveTemplate(template, null)
      setMine(restored)
      if (!restored.some((t) => sameTemplate(t, template))) toast.error('Couldn’t restore template')
    } } })
  }
  const openFile = async (picked: File) => {
    const read = await readListFile(picked)
    if ('error' in read) return setFileError(read.error)
    setFileError('')
    take(read.text)
    box.current?.focus()
  }

  return (
    <Modal onClose={dismiss} label={shared ? 'Shared with you' : 'Add a list of tasks'} className="max-w-[640px]">
      <div
        data-quick-add
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) void submit()
        }}
      >
        <div className="px-5 pt-5">
          <h2 className="font-display text-[20px] font-bold tracking-[-0.015em]">{shared ? 'Shared with you' : 'Add a list of tasks'}</h2>
          {!shared && (
            <>
              <p id="add-list-hint" className="mt-1 text-[13.5px] leading-relaxed text-ink-2">
                One task per line, or paste a spreadsheet. Indented lines become a checklist. End a line with a date, #label, @name or !high.
              </p>
              <textarea
                ref={box}
                autoFocus
                rows={6}
                value={text}
                readOnly={saving}
                onChange={(e) => take(e.target.value)}
                placeholder={EXAMPLE}
                aria-label="Your list"
                aria-describedby="add-list-hint"
                className="scrollbar-thin mt-3 block max-h-[30vh] min-h-24 w-full resize-y rounded-xl bg-surface-2 px-3 py-2.5 text-[14px] leading-relaxed outline-none placeholder:text-ink-3 focus:ring-2 focus:ring-accent"
              />
              {!text.trim() && (
                <div role="group" aria-labelledby="list-templates" className="mt-3 flex flex-wrap items-center gap-1.5">
                  <span id="list-templates" className="mr-1 text-[13px] text-ink-2">
                    Or start with
                  </span>
                  {mine.map((t) => (
                    <span key={t.name} className="flex max-w-full items-center rounded-lg bg-accent-soft text-accent-ink">
                      <button type="button" className="min-h-8 min-w-0 truncate rounded-lg pl-2.5 text-[13px] font-medium" onClick={() => (setText(t.text), box.current?.focus())}>
                        {t.name}
                      </button>
                      <IconButton label={`Remove template: ${t.name}`} onClick={() => forget(t)}>
                        <X className="size-3.5" />
                      </IconButton>
                    </span>
                  ))}
                  {LIST_TEMPLATES.filter((t) => !mine.some((m) => sameName(m.name, t.name))).map((t) => (
                    <Button key={t.name} size="sm" onClick={() => (setText(t.text), box.current?.focus())}>
                      {t.name}
                    </Button>
                  ))}
                  <Button size="sm" onClick={() => file.current?.click()}>
                    <FileText className="size-3.5" aria-hidden />
                    Trello or CSV file
                  </Button>
                  <input
                    ref={file}
                    type="file"
                    accept=".csv,.tsv,.txt,.md,.json,text/csv,application/json"
                    aria-label="Trello or CSV file"
                    hidden
                    onChange={(e) => {
                      const picked = e.target.files?.[0]
                      e.target.value = ''
                      if (picked) void openFile(picked)
                    }}
                  />
                  {fileError && <p role="alert" className="w-full text-[13px] font-medium text-danger">{fileError}</p>}
                </div>
              )}
              {tasks.length > 0 && !tooMany && text.length <= MAX_TEMPLATE_TEXT && <SaveTemplate text={text} mine={mine} onSaved={setMine} onClosed={() => box.current?.focus()} />}
            </>
          )}
          {failed && (
            <p role="alert" className="mt-2 text-[13px] font-medium text-danger">
              These couldn’t be saved. The rest are on your board. Check your connection and try again.
            </p>
          )}
        </div>

        {tasks.length > 0 && (
          <ul aria-label="Tasks to add" tabIndex={0} className="scrollbar-thin mx-5 mt-4 max-h-[34vh] divide-y divide-line overflow-y-auto rounded-xl border border-line">
            {rows.slice(0, MAX_LIST).map(({ task: t, on }, i) => (
              <li key={i} className="flex gap-2.5 px-3 py-2.5">
                <span className="mt-[3px]" title={STATUS_META[statusOf(t, status)].label}>
                  <StatusIcon status={statusOf(t, status)} size={16} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] leading-snug font-medium break-words">
                    {t.title}
                    {statusOf(t, status) !== status && <span className="sr-only">, {t.done ? 'already done' : STATUS_META[statusOf(t, status)].label}</span>}
                  </p>
                  {on && <p className="mt-0.5 text-[12.5px]"><OnBoard task={on} /></p>}
                  {t.full && <p className="mt-0.5 text-[12.5px] text-ink-3">The whole line goes in the description.</p>}
                  {(t.matches.length > 0 || t.checklist.length > 0) && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                      {t.matches.length > 0 && (
                        <QuickAddMatches
                          matches={t.matches}
                          label={`Added to “${t.title}”`}
                          onKeep={table ? undefined : (raw) => setKeep((k) => ({ ...k, [t.line]: [...(k[t.line] ?? []), raw] }))}
                        />
                      )}
                      {t.checklist.length > 0 && (
                        <span className="inline-flex items-center gap-1 text-[12px] font-medium text-ink-2" title={t.checklist.map((c) => c.text).join('\n')}>
                          <ListChecks className="size-3.5" aria-hidden />
                          {t.checklist.length} checklist {t.checklist.length === 1 ? 'item' : 'items'}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        <p role="status" className="px-5 pt-2 text-[12.5px] text-ink-3 empty:hidden">
          {cards > 0 && tasks.length > 0 && !tooMany && `The first ${MAX_LIST} of ${cards} cards, unfinished ones first. `}
          {tooMany
            ? `That’s ${tasks.length} tasks. You can add up to ${MAX_LIST} at a time.`
            : table && table.leftOut.length > 0
            ? `Left out, with no match here: ${table.leftOut.slice(0, 5).join(', ')}${table.leftOut.length > 5 ? ` and ${table.leftOut.length - 5} more` : ''}.${table.ambiguousDates ? ' Mixed dates: use YYYY-MM-DD.' : ''}`
            : headings.length > 0
              ? `Leaving out ${headings.length} ${headings.length === 1 ? 'heading' : 'headings'}.`
              : ''}
        </p>
        {repeats > 0 && (
          <Button size="sm" className="mx-5 mt-2" disabled={saving} onClick={() => setOnlyNew(!onlyNew)}>
            {onlyNew ? 'Put back' : 'Leave out'} {repeats} already on your board
          </Button>
        )}
        {newNames.length > 0 && !tooMany && (
          <Button size="sm" className="mx-5 mt-2" disabled={saving || naming} onClick={() => void addNames()}>
            <Plus className="size-3.5" aria-hidden />
            Add {newNames.join(' and ')}
          </Button>
        )}

        <footer className="mt-4 flex flex-wrap items-center gap-2 rounded-b-2xl border-t border-line px-5 py-3">
          {!shared && (
            <div className="-ml-2 flex items-center text-[13px] text-ink-3">
              <span className="pl-2">Add to</span>
              <StatusPicker value={status} onChange={setStatus} />
            </div>
          )}
          <div className="ml-auto flex gap-2">
            <Button variant="ghost" disabled={saving} onClick={finish}>
              Cancel
            </Button>
            <Button variant="primary" disabled={!canSubmit} onClick={() => void submit()}>
              {saving ? 'Adding…' : tasks.length > 0 ? `Add ${countTasks(tasks.length)}` : 'Add tasks'}
              <span className="hidden items-center gap-0.5 sm:inline-flex">
                <Kbd>{MOD}</Kbd>
                <Kbd>↵</Kbd>
              </span>
            </Button>
          </div>
        </footer>
      </div>
    </Modal>
  )
}

/** Keeps the list in the box to start from another time. */
function SaveTemplate({ text, mine, onSaved, onClosed }: { text: string; mine: ListTemplate[]; onSaved: (all: ListTemplate[]) => void; /** The name box is gone, so the keyboard needs somewhere to go. */ onClosed: () => void }) {
  const [name, setName] = useState<string | null>(null)
  const [failed, setFailed] = useState<'changed' | 'storage' | null>(null)
  const close = () => {
    setName(null)
    onClosed()
  }
  const saved = mine.find((t) => t.text === text)
  if (saved) return <p role="status" className="mt-2 text-[12.5px] text-ink-3">Template: {saved.name}</p>
  if (name === null)
    return (
      <Button size="sm" variant="ghost" className="mt-2 -ml-2.5" onClick={() => setName('')}>
        <Bookmark className="size-3.5" aria-hidden />
        Save as template
      </Button>
    )
  const expected = mine.find((t) => sameName(t.name, name)) ?? null
  const replacing = !!expected
  const full = !replacing && mine.length >= MAX_TEMPLATES
  return (
    <form
      className="mt-2 flex flex-wrap items-center gap-1.5"
      onSubmit={(e) => {
        e.preventDefault()
        if (!name.trim() || full) return
        const all = saveTemplate({ name, text }, expected)
        const current = all.find((t) => sameName(t.name, name))
        const done = current?.text === text
        setFailed(done ? null : sameTemplate(current, expected) ? 'storage' : 'changed')
        onSaved(all)
        if (!done) return
        close()
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return
        e.stopPropagation() // closes this, not the window
        close()
      }}
    >
      <input
        autoFocus
        value={name}
        maxLength={MAX_TEMPLATE_NAME}
        onChange={(e) => (setName(e.target.value), setFailed(null))}
        placeholder="Template name"
        aria-label="Template name"
        className="h-8 min-w-0 flex-1 rounded-lg bg-surface-2 px-2.5 text-[13px] outline-none placeholder:text-ink-3 focus:ring-2 focus:ring-accent pointer-coarse:h-11 pointer-coarse:text-base"
      />
      <Button size="sm" type="submit" variant="primary" disabled={!name.trim() || full}>{replacing ? 'Replace' : 'Save'}</Button>
      <IconButton label="Don’t save a template" onClick={close}>
        <X className="size-3.5" />
      </IconButton>
      {(full || failed) && <p role="alert" className="w-full text-[12.5px] text-ink-2">{full ? `You have ${MAX_TEMPLATES}. Remove one, or use its name to replace it.` : failed === 'changed' ? 'Template changed. Review it and try again.' : 'This browser couldn’t save it.'}</p>}
    </form>
  )
}
