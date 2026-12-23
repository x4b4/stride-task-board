import { FileText, ListChecks } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { useCreateTasks, useLabels, useMembers } from '../../hooks/queries'
import { countTasks } from '../../lib/bulk'
import { STATUS_META } from '../../lib/constants'
import { LIST_TEMPLATES } from '../../lib/listTemplates'
import { MOD } from '../../lib/platform'
import { MAX_LIST, parseTaskList, statusOf } from '../../lib/taskList'
import { parseTaskTable } from '../../lib/taskTable'
import type { Status } from '../../lib/types'
import { StatusIcon } from '../ui/Badges'
import { Button, Kbd } from '../ui/Button'
import { Modal } from '../ui/Overlay'
import { StatusPicker } from './fields'
import { QuickAddMatches } from './QuickAddMatches'

const EXAMPLE = `- Book the venue friday
- Send invitations @ava !high
  - Write the text
  - Check the guest list`

const MAX_FILE = 1_000_000

let draft = ''

/** Turns a pasted or typed list into tasks, showing what each line becomes before anything is added. */
export function AddListModal({ initialStatus, initialText, onClose }: { initialStatus: Status; initialText?: string; onClose: () => void }) {
  const { data: members = [] } = useMembers()
  const { data: labels = [] } = useLabels()
  const { create, saving } = useCreateTasks()
  const [text, setText] = useState(initialText ?? draft)
  const [status, setStatus] = useState(initialStatus)
  /** Recognized words to leave in a title, by line. */
  const [keep, setKeep] = useState<Record<string, string[]>>({})
  const [failed, setFailed] = useState(false)
  const [fileError, setFileError] = useState('')
  const box = useRef<HTMLTextAreaElement>(null)
  const file = useRef<HTMLInputElement>(null)

  const table = useMemo(() => parseTaskTable(text, { members, labels }), [text, members, labels])
  const { tasks, headings } = useMemo(
    () => (table ? { tasks: table.tasks, headings: [] } : parseTaskList(text, { members, labels, keep })),
    [table, text, members, labels, keep],
  )
  const tooMany = tasks.length > MAX_LIST
  const canSubmit = tasks.length > 0 && !tooMany && !saving

  // Closing by accident keeps the list for next time; adding it or cancelling clears it.
  const finish = () => {
    draft = ''
    onClose()
  }
  const dismiss = () => {
    if (saving) return // or a line that couldn't be saved would go unnoticed
    draft = text.trim() ? text : ''
    onClose()
  }
  const submit = async () => {
    if (!canSubmit) return
    const unsaved = await create(tasks, status)
    if (unsaved.length === 0) return finish()
    // Only what's missing stays, so trying again can't add anything twice.
    setText([...(table ? [table.header] : []), ...unsaved.map((t) => t.source)].join('\n'))
    setFailed(true)
  }
  const openFile = async (picked: File) => {
    const content = picked.size <= MAX_FILE ? await picked.text().catch(() => '') : ''
    if (!content.trim()) return setFileError(picked.size > MAX_FILE ? 'That file is too big. The limit is 1 MB.' : 'That file couldn’t be read.')
    setFileError('')
    setText(content)
    box.current?.focus()
  }

  return (
    <Modal onClose={dismiss} label="Add a list of tasks" className="max-w-[640px]">
      <div
        data-quick-add
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) void submit()
        }}
      >
        <div className="px-5 pt-5">
          <h2 className="font-display text-[20px] font-bold tracking-[-0.015em]">Add a list of tasks</h2>
          <p id="add-list-hint" className="mt-1 text-[13.5px] leading-relaxed text-ink-2">
            One task per line, or paste a spreadsheet. Indented lines become a checklist. End a line with a date, #label, @name or !high.
          </p>
          <textarea
            ref={box}
            autoFocus
            rows={6}
            value={text}
            readOnly={saving}
            onChange={(e) => (setText(e.target.value), setFailed(false))}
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
              {LIST_TEMPLATES.map((t) => (
                <Button key={t.name} size="sm" onClick={() => (setText(t.text), box.current?.focus())}>
                  {t.name}
                </Button>
              ))}
              <Button size="sm" onClick={() => file.current?.click()}>
                <FileText className="size-3.5" aria-hidden />
                CSV file
              </Button>
              <input
                ref={file}
                type="file"
                accept=".csv,.tsv,.txt,text/csv"
                aria-label="CSV file"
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
          {failed && (
            <p role="alert" className="mt-2 text-[13px] font-medium text-danger">
              These couldn’t be saved. The rest are on your board. Check your connection and try again.
            </p>
          )}
        </div>

        {tasks.length > 0 && (
          <ul aria-label="Tasks to add" tabIndex={0} className="scrollbar-thin mx-5 mt-4 max-h-[34vh] divide-y divide-line overflow-y-auto rounded-xl border border-line">
            {tasks.slice(0, MAX_LIST).map((t, i) => (
              <li key={i} className="flex gap-2.5 px-3 py-2.5">
                <span className="mt-[3px]" title={STATUS_META[statusOf(t, status)].label}>
                  <StatusIcon status={statusOf(t, status)} size={16} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] leading-snug font-medium break-words">
                    {t.title}
                    {statusOf(t, status) !== status && <span className="sr-only">, {t.done ? 'already done' : STATUS_META[statusOf(t, status)].label}</span>}
                  </p>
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
          {tooMany
            ? `That’s ${tasks.length} tasks. You can add up to ${MAX_LIST} at a time.`
            : table && table.leftOut.length > 0
            ? `Left out, with no match here: ${table.leftOut.slice(0, 5).join(', ')}${table.leftOut.length > 5 ? ` and ${table.leftOut.length - 5} more` : ''}.`
            : headings.length > 0
              ? `Leaving out ${headings.length} ${headings.length === 1 ? 'heading' : 'headings'}.`
              : ''}
        </p>

        <footer className="mt-4 flex flex-wrap items-center gap-2 rounded-b-2xl border-t border-line px-5 py-3">
          <div className="-ml-2 flex items-center text-[13px] text-ink-3">
            <span className="pl-2">Add to</span>
            <StatusPicker value={status} onChange={setStatus} />
          </div>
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
