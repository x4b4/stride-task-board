import { format } from 'date-fns'
import { ArrowRight, Trash2, X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useActivity, useAddComment, useComments, useDeleteComment, useDeleteTask, useLabels, useMembers, useUpdateTask } from '../../hooks/queries'
import { PRIORITY_META, STATUS_META } from '../../lib/constants'
import { formatDue, timeAgo } from '../../lib/dates'
import type { Activity, Comment, Priority, Status, Task } from '../../lib/types'
import { PriorityIcon, StatusIcon } from '../ui/Badges'
import { Button, IconButton, Kbd } from '../ui/Button'
import { Drawer } from '../ui/Overlay'
import { DateField, FieldRow, LabelPicker, MemberPicker, PriorityPicker, StatusPicker } from './fields'

export function TaskDetailDrawer({ task, onClose }: { task: Task; onClose: () => void }) {
  const { data: members = [] } = useMembers()
  const { data: labels = [] } = useLabels()
  const update = useUpdateTask()
  const remove = useDeleteTask()
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (!confirmDelete) return
    const t = setTimeout(() => setConfirmDelete(false), 3000)
    return () => clearTimeout(t)
  }, [confirmDelete])

  return (
    <Drawer onClose={onClose} label={`Task: ${task.title}`}>
      <header className="flex h-12 shrink-0 items-center gap-2 border-b border-line px-3">
        <StatusPicker value={task.status} onChange={(status) => update(task.id, { status })} />
        <span className="text-[12px] text-ink-3">Created {timeAgo(task.created_at)}</span>
        <div className="ml-auto flex items-center gap-1">
          <Button
            size="sm"
            variant={confirmDelete ? 'danger' : 'ghost'}
            onClick={() => {
              if (!confirmDelete) return setConfirmDelete(true)
              remove.mutate(task.id)
              onClose()
            }}
          >
            <Trash2 className="size-3.5" />
            {confirmDelete ? 'Click to confirm' : 'Delete'}
          </Button>
          <IconButton label="Close" onClick={onClose}>
            <X className="size-4" />
          </IconButton>
        </div>
      </header>

      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
        <div className="px-5 pt-5">
          <EditableText
            key={`title-${task.id}`}
            value={task.title}
            placeholder="Task title"
            required
            maxLength={200}
            className="text-[20px] font-semibold tracking-[-0.015em]"
            onSave={(title) => update(task.id, { title })}
          />
          <EditableText
            key={`desc-${task.id}`}
            value={task.description ?? ''}
            placeholder="Add a description…"
            multiline
            maxLength={5000}
            className="mt-2 min-h-[60px] text-[13.5px] leading-relaxed text-ink-2"
            onSave={(d) => update(task.id, { description: d || null })}
          />
        </div>

        <div className="mx-5 mt-3 border-y border-line py-3">
          <FieldRow label="Priority">
            <PriorityPicker value={task.priority} onChange={(priority) => update(task.id, { priority })} />
          </FieldRow>
          <FieldRow label="Due date">
            <DateField value={task.due_date} onChange={(due_date) => update(task.id, { due_date })} />
          </FieldRow>
          <FieldRow label="Assignees">
            <MemberPicker members={members} value={task.assignee_ids} onChange={(assignee_ids) => update(task.id, { assignee_ids })} />
          </FieldRow>
          <FieldRow label="Labels">
            <LabelPicker labels={labels} value={task.label_ids} onChange={(label_ids) => update(task.id, { label_ids })} />
          </FieldRow>
        </div>

        <ActivityFeed task={task} />
      </div>

      <CommentComposer taskId={task.id} />
    </Drawer>
  )
}

/** Inline-editable text that saves on blur / Enter and reverts on Escape. */
function EditableText({
  value,
  onSave,
  placeholder,
  multiline,
  required,
  maxLength,
  className,
}: {
  value: string
  onSave: (v: string) => void
  placeholder: string
  multiline?: boolean
  required?: boolean
  maxLength: number
  className?: string
}) {
  const [draft, setDraft] = useState(value)
  const [savedValue, setSavedValue] = useState(value)
  const ref = useRef<HTMLTextAreaElement>(null)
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

  const commit = () => {
    const next = multiline ? draft.trim() : draft.replace(/\s+/g, ' ').trim()
    if (required && !next) return setDraft(value)
    if (next !== value) onSave(next)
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
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation()
          setDraft(value)
          e.currentTarget.blur()
        } else if (e.key === 'Enter' && (!multiline || e.metaKey || e.ctrlKey)) {
          e.preventDefault()
          e.currentTarget.blur()
        }
      }}
      className={`-mx-1.5 block w-[calc(100%+12px)] resize-none overflow-hidden rounded-md bg-transparent px-1.5 py-0.5 outline-none placeholder:text-ink-3 hover:bg-surface-2/60 focus:bg-surface-2/60 ${className ?? ''}`}
    />
  )
}

// ---------------------------------------------------------------- activity + comments

type FeedItem = { kind: 'activity'; at: string; item: Activity } | { kind: 'comment'; at: string; item: Comment }

function ActivityFeed({ task }: { task: Task }) {
  const activity = useActivity(task.id)
  const comments = useComments(task.id)
  const deleteComment = useDeleteComment(task.id)

  const loading = activity.isPending || comments.isPending
  const error = activity.error ?? comments.error

  const items: FeedItem[] = [
    ...(activity.data ?? []).map((a) => ({ kind: 'activity' as const, at: a.created_at, item: a })),
    ...(comments.data ?? []).map((c) => ({ kind: 'comment' as const, at: c.created_at, item: c })),
  ].sort((a, b) => a.at.localeCompare(b.at))

  return (
    <section className="px-5 py-5" aria-label="Activity">
      <h3 className="mb-3 text-[13px] font-semibold">Activity</h3>
      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center gap-2">
              <div className="skeleton size-4 rounded-full" />
              <div className="skeleton h-3 rounded" style={{ width: `${55 - i * 12}%` }} />
            </div>
          ))}
        </div>
      ) : error ? (
        <p className="rounded-lg bg-danger-soft px-3 py-2 text-[12.5px] text-danger">
          Couldn’t load activity.{' '}
          <button className="font-medium underline" onClick={() => (activity.refetch(), comments.refetch())}>
            Retry
          </button>
        </p>
      ) : (
        <ol className="relative space-y-3 before:absolute before:top-2 before:bottom-2 before:left-[7px] before:w-px before:bg-line">
          {items.map((entry) =>
            entry.kind === 'activity' ? (
              <ActivityRow key={entry.item.id} activity={entry.item} />
            ) : (
              <CommentRow key={entry.item.id} comment={entry.item} onDelete={() => deleteComment.mutate(entry.item.id)} />
            ),
          )}
        </ol>
      )}
    </section>
  )
}

const statusLabel = (s: string | null | undefined) => (s && s in STATUS_META ? STATUS_META[s as Status].label : s ?? '—')
const priorityLabel = (p: string | null | undefined) => (p && p in PRIORITY_META ? PRIORITY_META[p as Priority].label : p ?? '—')

function describeActivity(a: Activity): ReactNode {
  const m = a.meta
  const strong = (t: ReactNode) => <span className="font-medium text-ink">{t}</span>
  switch (a.kind) {
    case 'created':
      return <>created this task</>
    case 'status_changed':
      return (
        <>
          moved from {strong(statusLabel(m.from))} <ArrowRight className="inline size-3 align-[-1px]" /> {strong(statusLabel(m.to))}
        </>
      )
    case 'priority_changed':
      return <>changed priority from {strong(priorityLabel(m.from))} to {strong(priorityLabel(m.to))}</>
    case 'due_date_changed':
      return m.to ? <>set the due date to {strong(formatDue(m.to))}</> : <>removed the due date</>
    case 'title_changed':
      return <>renamed this to {strong(`“${m.to}”`)}</>
    case 'description_changed':
      return <>updated the description</>
    case 'assigned':
      return <>assigned {strong(m.name)}</>
    case 'unassigned':
      return <>unassigned {strong(m.name)}</>
    case 'labeled':
      return <>added label {strong(m.name)}</>
    case 'unlabeled':
      return <>removed label {strong(m.name)}</>
    default:
      return <>updated this task</>
  }
}

function activityIcon(a: Activity) {
  if (a.kind === 'status_changed' && a.meta.to) return <StatusIcon status={a.meta.to as Status} />
  if (a.kind === 'priority_changed' && a.meta.to) return <PriorityIcon priority={a.meta.to as Priority} />
  return <span className="m-[3px] size-2 rounded-full bg-line-strong" />
}

function ActivityRow({ activity }: { activity: Activity }) {
  return (
    <li className="relative flex items-start gap-2.5 text-[12.5px] text-ink-2">
      <span className="relative z-10 flex size-[15px] shrink-0 items-center justify-center bg-surface">{activityIcon(activity)}</span>
      <p className="leading-[15px]">
        <span className="font-medium text-ink">You</span> {describeActivity(activity)}
        <span className="text-ink-3" title={format(new Date(activity.created_at), 'PPpp')}>
          {' '}
          · {timeAgo(activity.created_at)}
        </span>
      </p>
    </li>
  )
}

function CommentRow({ comment, onDelete }: { comment: Comment; onDelete: () => void }) {
  return (
    <li className="group relative ml-[22px] rounded-lg border border-line bg-surface px-3 py-2.5">
      <div className="mb-1 flex items-center gap-2 text-[12px]">
        <span className="font-medium">You</span>
        <span className="text-ink-3" title={format(new Date(comment.created_at), 'PPpp')}>
          {timeAgo(comment.created_at)}
        </span>
        <button
          onClick={onDelete}
          className="ml-auto text-ink-3 opacity-0 transition-opacity group-hover:opacity-100 hover:text-danger focus:opacity-100"
          aria-label="Delete comment"
        >
          <Trash2 className="size-3.5" />
        </button>
      </div>
      <p className="text-[13px] leading-relaxed whitespace-pre-wrap text-ink">{comment.body}</p>
    </li>
  )
}

function CommentComposer({ taskId }: { taskId: string }) {
  const [body, setBody] = useState('')
  const add = useAddComment(taskId)
  const submit = () => {
    const text = body.trim()
    if (!text || add.isPending) return
    add.mutate(text, { onSuccess: () => setBody('') })
  }
  return (
    <div className="shrink-0 border-t border-line p-3">
      <div className="rounded-lg bg-surface-2/60 p-2 focus-within:ring-1 focus-within:ring-accent/50">
        <textarea
          value={body}
          rows={2}
          maxLength={2000}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault()
              submit()
            }
          }}
          placeholder="Leave a comment…"
          aria-label="Comment"
          className="w-full resize-none bg-transparent px-1 text-[13px] outline-none placeholder:text-ink-3"
        />
        <div className="flex items-center justify-end gap-2">
          <span className="hidden items-center gap-0.5 text-ink-3 sm:inline-flex">
            <Kbd>⌘</Kbd>
            <Kbd>↵</Kbd>
          </span>
          <Button size="sm" variant="primary" onClick={submit} disabled={!body.trim() || add.isPending}>
            {add.isPending ? 'Posting…' : 'Comment'}
          </Button>
        </div>
      </div>
    </div>
  )
}
