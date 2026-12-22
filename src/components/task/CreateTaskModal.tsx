import { useState, type FormEvent } from 'react'
import { useCreateTask, useLabels, useMembers } from '../../hooks/queries'
import { MOD } from '../../lib/platform'
import type { Priority, Status } from '../../lib/types'
import { Button, Kbd } from '../ui/Button'
import { Modal } from '../ui/Overlay'
import { DateField, FieldRow, LabelPicker, MemberPicker, PriorityPicker, StatusPicker } from './fields'

export function CreateTaskModal({ initialStatus, onClose }: { initialStatus: Status; onClose: () => void }) {
  const { data: members = [] } = useMembers()
  const { data: labels = [] } = useLabels()
  const create = useCreateTask()

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [status, setStatus] = useState<Status>(initialStatus)
  const [priority, setPriority] = useState<Priority>('normal')
  const [dueDate, setDueDate] = useState<string | null>(null)
  const [assigneeIds, setAssigneeIds] = useState<string[]>([])
  const [labelIds, setLabelIds] = useState<string[]>([])

  const canSubmit = title.trim().length > 0 && !create.isPending

  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    if (!canSubmit) return
    create.mutate(
      {
        title: title.trim(),
        description: description.trim() || null,
        status,
        priority,
        due_date: dueDate,
        assignee_ids: assigneeIds,
        label_ids: labelIds,
      },
      { onSuccess: onClose },
    )
  }

  return (
    <Modal onClose={onClose} label="Create task">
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
          <textarea
            value={description}
            maxLength={5000}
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
          <FieldRow label="Assignees">
            <MemberPicker members={members} value={assigneeIds} onChange={setAssigneeIds} />
          </FieldRow>
          <FieldRow label="Labels">
            <LabelPicker labels={labels} value={labelIds} onChange={setLabelIds} />
          </FieldRow>
        </div>

        <footer className="flex items-center justify-end gap-2 rounded-b-2xl border-t border-line px-5 py-3">
          <Button variant="ghost" onClick={onClose}>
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
