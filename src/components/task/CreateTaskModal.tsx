import { useMemo, useState, type FormEvent } from 'react'
import { useCreateTask, useLabels, useMembers, useTasks } from '../../hooks/queries'
import { MOD } from '../../lib/platform'
import { withEstimate } from '../../lib/estimate'
import { withRepeat } from '../../lib/repeat'
import { sameTitles } from '../../lib/sameTask'
import type { Priority, Repeat, Status } from '../../lib/types'
import { Button, Kbd } from '../ui/Button'
import { Modal } from '../ui/Overlay'
import { DateField, EstimatePicker, FieldRow, LabelPicker, MemberPicker, PriorityPicker, RepeatPicker, StatusPicker } from './fields'
import { OnBoard } from './OnBoard'

let draft: {
  title: string
  description: string
  priority: Priority
  dueDate: string | null
  repeat: Repeat | undefined
  estimate: number | undefined
  assigneeIds: string[]
  labelIds: string[]
} | null = null

export function CreateTaskModal({ initialStatus, initialDue, initialPerson, initialText, returnFocus, onClose }: { initialStatus: Status; initialDue?: string; initialPerson?: string; initialText?: { title?: string; description?: string | null }; returnFocus?: HTMLElement; onClose: () => void }) {
  const { data: members = [] } = useMembers()
  const { data: labels = [] } = useLabels()
  const { data: board = [] } = useTasks()
  const find = useMemo(() => sameTitles(board), [board])
  const create = useCreateTask()

  // An app-icon shortcut or incoming share is a separate task, not a continuation of a draft.
  const previous = initialText === undefined ? draft : null
  const [title, setTitle] = useState(initialText?.title ?? previous?.title ?? '')
  const [description, setDescription] = useState(initialText?.description ?? previous?.description ?? '')
  const [status, setStatus] = useState<Status>(initialStatus)
  const [priority, setPriority] = useState<Priority>(previous?.priority ?? 'normal')
  const [dueDate, setDueDate] = useState<string | null>(initialDue ?? previous?.dueDate ?? null)
  const [repeat, setRepeat] = useState<Repeat | undefined>(previous?.repeat)
  const [estimate, setEstimate] = useState<number | undefined>(previous?.estimate)
  const [assigneeIds, setAssigneeIds] = useState<string[]>(initialPerson ? [initialPerson] : previous?.assigneeIds ?? [])
  const [labelIds, setLabelIds] = useState<string[]>(previous?.labelIds ?? [])

  // Closing by accident keeps what was typed for next time; creating or cancelling clears it.
  const finish = () => {
    if (initialText === undefined) draft = null
    onClose()
  }
  const dismiss = () => {
    if (create.isPending) return
    if (initialText === undefined) draft = title.trim() || description.trim() ? { title, description, priority, dueDate, repeat, estimate, assigneeIds, labelIds } : null
    onClose()
  }

  const same = create.isPending ? undefined : find(title, status)
  const canSubmit = title.trim().length > 0 && !create.isPending

  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    if (!canSubmit) return
    const notes = estimate ? withEstimate(description, estimate) : description.trim() || null
    create.mutate(
      {
        title: title.trim(),
        description: repeat && status !== 'done' ? withRepeat(notes, repeat) : notes,
        status,
        priority,
        due_date: dueDate,
        // A draft can outlive a person or label it mentions.
        assignee_ids: assigneeIds.filter((id) => members.some((m) => m.id === id)),
        label_ids: labelIds.filter((id) => labels.some((l) => l.id === id)),
      },
      { onSuccess: finish },
    )
  }

  return (
    <Modal onClose={dismiss} label="Create task" returnFocus={returnFocus}>
      <form
        onSubmit={submit}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit()
        }}
      >
        <div className="px-5 pt-4">
          <h2 className="text-[13px] font-medium text-ink-3">New task</h2>
          <input
            autoFocus
            value={title}
            maxLength={200}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What needs doing?"
            aria-label="Task title"
            className="mt-1 w-full bg-transparent font-display text-[22px] font-bold tracking-[-0.02em] outline-none placeholder:text-ink-3"
          />
          <p role="status" className="text-[13px]">{same && <OnBoard task={same} />}</p>
          <textarea
            value={description}
            // Leaves room for the repeat and time lines.
            maxLength={4950}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add a description…"
            aria-label="Description"
            rows={3}
            className="mt-2 w-full resize-none bg-transparent text-[14px] leading-relaxed text-ink-2 outline-none placeholder:text-ink-3"
          />
        </div>

        <div className="border-t border-line px-5 py-3">
          <FieldRow label="Status">
            <StatusPicker value={status} onChange={setStatus} />
          </FieldRow>
          <FieldRow label="Priority">
            <PriorityPicker value={priority} onChange={setPriority} />
          </FieldRow>
          <FieldRow label="Due date">
            <DateField value={dueDate} onChange={setDueDate} />
          </FieldRow>
          <FieldRow label="Time needed">
            <EstimatePicker value={estimate} onChange={setEstimate} />
          </FieldRow>
          {status !== 'done' && (
            <FieldRow label="Repeat">
              <RepeatPicker value={repeat} onChange={setRepeat} />
            </FieldRow>
          )}
          <FieldRow label="Assignees">
            <MemberPicker members={members} value={assigneeIds} onChange={setAssigneeIds} />
          </FieldRow>
          <FieldRow label="Labels">
            <LabelPicker labels={labels} value={labelIds} onChange={setLabelIds} />
          </FieldRow>
        </div>

        <footer className="flex items-center justify-end gap-2 rounded-b-2xl border-t border-line px-5 py-3">
          <Button variant="ghost" onClick={finish} disabled={create.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={!canSubmit}>
            {create.isPending ? 'Creating…' : 'Create task'}
            <span className="hidden items-center gap-0.5 sm:inline-flex">
              <Kbd>{MOD}</Kbd>
              <Kbd>↵</Kbd>
            </span>
          </Button>
        </footer>
      </form>
    </Modal>
  )
}
