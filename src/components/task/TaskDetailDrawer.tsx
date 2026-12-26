import { format } from 'date-fns'
import { ArrowRight, ChevronDown, Copy, ExternalLink, Pencil, Timer, Trash2, Workflow, X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { useActivity, useAddComment, useComments, useDeleteComment, useDeleteTasks, useDuplicateTask, useLabels, useMembers, useStepToTask, useTasks, useUpdateTask } from '../../hooks/queries'
import { activityFeed } from '../../lib/activityFeed'
import { PRIORITY_META, STATUS_META } from '../../lib/constants'
import { changeDescription, parseDescription, serializeDescription, type ChecklistItem } from '../../lib/checklist'
import { formatDue, timeAgo } from '../../lib/dates'
import { linksIn } from '../../lib/linkify'
import { hasFormatting, parseMarkdown } from '../../lib/markdown'
import { MOD } from '../../lib/platform'
import { withEstimate } from '../../lib/estimate'
import { withRepeat } from '../../lib/repeat'
import { heldUpBy, waitChoices, waitingTasks, withWaiting } from '../../lib/waiting'
import type { Activity, Comment, Priority, Repeat, Status, Task } from '../../lib/types'
import { PriorityIcon, StatusIcon } from '../ui/Badges'
import { Button, IconButton, Kbd } from '../ui/Button'
import { FormattedText } from '../ui/FormattedText'
import { LinkedText } from '../ui/LinkedText'
import { Drawer } from '../ui/Overlay'
import { Checklist } from './Checklist'
import { DateField, EstimatePicker, FieldRow, LabelPicker, MemberPicker, PriorityPicker, RepeatPicker, StatusPicker, TaskChip, WaitPicker } from './fields'

export function TaskDetailDrawer({ task, onClose, onOpen, onFocus, onOpenMap }: { task: Task; onClose: () => void; onOpen: (id: string) => void; onFocus: () => void; onOpenMap: () => void }) {
  const { data: members = [] } = useMembers()
  const { data: labels = [] } = useLabels()
  const update = useUpdateTask()
  const remove = useDeleteTasks()
  const stepToTask = useStepToTask()
  const { duplicate, isPending: duplicating } = useDuplicateTask()
  const { data: tasks = [] } = useTasks()
  const waiting = waitingTasks(tasks)
  const waitsOn = waiting.get(task.id) ?? []
  const heldUp = heldUpBy(task.id, tasks, waiting)
  const { prose, items, repeat, waitsOn: waitIds, estimate, spent } = parseDescription(task.description)
  const links = linksIn(prose)
  const blocks = parseMarkdown(prose)
  const formatted = hasFormatting(blocks)
  const [editing, setEditing] = useState(false)
  const editRef = useRef<HTMLButtonElement>(null)
  const saveDescription = (nextProse: string, nextItems: ChecklistItem[], nextRepeat = repeat, nextEstimate = estimate, nextSpent = spent) => {
    const description = serializeDescription(nextProse, nextItems, nextRepeat, waitIds, nextEstimate, nextSpent)
    if ((description?.length ?? 0) > 5000) {
      toast.error('That’s too long', { description: 'The description and checklist share a 5,000 character limit.' })
      return false
    }
    update(task.id, { description })
    return true
  }

  const setRepeat = (next: Repeat | undefined) => {
    const description = withRepeat(task.description, next)
    if ((description?.length ?? 0) > 5000) return void toast.error('The description is too long to add a repeat')
    update(task.id, { description })
  }

  const setEstimate = (next: number | undefined) => {
    const description = withEstimate(task.description, next)
    if ((description?.length ?? 0) > 5000) return void toast.error('The description is too long to add this')
    update(task.id, { description })
  }

  const setWaiting = (ids: string[]) => {
    const description = withWaiting(task.description, ids)
    if ((description?.length ?? 0) > 5000) return void toast.error('The description is too long to add this')
    update(task.id, { description })
  }

  return (
    <Drawer onClose={onClose} label={`Task: ${task.title}`}>
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line px-3">
        <StatusPicker value={task.status} onChange={(status) => update(task.id, { status })} />
        <span className="hidden text-[12.5px] text-ink-3 sm:inline">Created {timeAgo(task.created_at)}</span>
        <div className="ml-auto flex items-center gap-1">
          <IconButton label="Focus on this task" onClick={onFocus}>
            <Timer className="size-4" />
          </IconButton>
          <IconButton label="Duplicate task" onClick={() => duplicate(task, (copy) => onOpen(copy.id))} disabled={duplicating}>
            <Copy className="size-4" />
          </IconButton>
          <IconButton label="Delete task" className="hover:text-danger" onClick={() => (onClose(), remove([task]))}>
            <Trash2 className="size-4" />
          </IconButton>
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
            className="font-display text-[24px] leading-tight font-bold tracking-[-0.02em]"
            onSave={(title) => void update(task.id, { title })}
          />
          {formatted && !editing ? (
            // The button does the same for a keyboard.
            <div className="group relative mt-2 min-h-[48px] cursor-text pr-9 text-[14px] leading-relaxed text-ink-2"
              onClick={(e) => {
                if (!(e.target as Element).closest('a, pre') && getSelection()?.isCollapsed !== false) setEditing(true)
              }}>
              <FormattedText blocks={blocks} />
              <IconButton ref={editRef} label="Edit description" className="absolute -top-1 -right-1" onClick={() => setEditing(true)}>
                <Pencil className="size-3.5" />
              </IconButton>
            </div>
          ) : (
            <EditableText
              key={`desc-${task.id}`}
              value={prose}
              placeholder="Add a description…"
              multiline
              autoFocus={editing}
              maxLength={5000}
              className="mt-2 min-h-[48px] text-[14px] leading-relaxed text-ink-2"
              onSave={(d) => {
                // A checklist typed as Markdown joins the items below.
                const typed = parseDescription(d)
                return saveDescription(typed.prose, [...items, ...typed.items], typed.repeat ?? repeat, typed.estimate ?? estimate, typed.spent ?? spent)
              }}
              onDone={(byKey) => {
                setEditing(false)
                if (byKey) window.setTimeout(() => editRef.current?.focus(), 0)
              }}
            />
          )}
          {links.length > 0 && !(formatted && !editing) && (
            <ul aria-label="Links" className="mt-1.5 flex flex-wrap gap-1.5">
              {links.map(({ href, name }) => (
                <li key={href} className="max-w-full">
                  <a href={href} target="_blank" rel="noopener noreferrer nofollow" title={href}
                    className="flex min-h-8 items-center gap-1.5 rounded-lg bg-surface-2 px-2.5 text-[13px] font-medium text-accent-ink hover:underline pointer-coarse:min-h-11">
                    <span className="truncate">{name}</span>
                    <ExternalLink className="size-3.5 shrink-0" aria-hidden />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        <Checklist key={task.id} items={items} onChange={(next) => saveDescription(prose, next)} onMakeTask={(i) => stepToTask(task, i, items[i])} />

        <div className="mx-5 mt-4 border-y border-line py-3">
          <FieldRow label="Priority">
            <PriorityPicker value={task.priority} onChange={(priority) => update(task.id, { priority })} />
          </FieldRow>
          <FieldRow label="Due date">
            <DateField value={task.due_date} onChange={(due_date) => update(task.id, { due_date })} />
          </FieldRow>
          <FieldRow label="Time needed">
            <div className="flex flex-wrap items-center gap-1">
              <EstimatePicker value={estimate} onChange={setEstimate} />
              {spent && <EstimatePicker spent over={!!estimate && spent > estimate} value={spent} onChange={(next) => update(task.id, { description: changeDescription(task.description, { spent: next }) })} />}
            </div>
          </FieldRow>
          {task.status !== 'done' && (
            <FieldRow label="Repeat">
              <RepeatPicker value={repeat} onChange={setRepeat} />
            </FieldRow>
          )}
          {task.status !== 'done' && (
            <FieldRow label="Waiting on">
              <div className="flex items-start justify-between gap-1">
                <WaitPicker value={waitsOn} choices={waitChoices(task, tasks, waiting)} onOpen={onOpen} onChange={setWaiting} />
                {(waitsOn.length > 0 || heldUp.length > 0) && (
                  <Button variant="ghost" size="sm" className="px-2" onClick={onOpenMap}>
                    <Workflow className="size-3.5" />
                    Map
                  </Button>
                )}
              </div>
            </FieldRow>
          )}
          {heldUp.length > 0 && (
            <FieldRow label="Holding up">
              <div className="flex flex-wrap gap-1.5">
                {heldUp.map((t) => (
                  <TaskChip key={t.id} task={t} onOpen={onOpen} />
                ))}
              </div>
            </FieldRow>
          )}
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
    if (required && !next) return setDraft(value)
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

// ---------------------------------------------------------------- activity + comments

function ActivityFeed({ task }: { task: Task }) {
  const activity = useActivity(task.id)
  const comments = useComments(task.id)
  const deleteComment = useDeleteComment(task.id)
  const [showEarlier, setShowEarlier] = useState(false)

  const loading = activity.isPending || comments.isPending
  const error = activity.error ?? comments.error

  const { items, earlierCount } = activityFeed(activity.data ?? [], comments.data ?? [], showEarlier)

  return (
    <section className="px-5 py-5" aria-label="Activity">
      <h3 className="mb-3 font-display text-[16px] font-bold">Activity</h3>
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
        <>
          {earlierCount > 0 && (
            <Button size="sm" variant="ghost" className="mb-3" aria-expanded={showEarlier} aria-controls="task-activity-feed"
              onClick={() => setShowEarlier((show) => !show)}>
              <ChevronDown className={`size-3.5 transition-transform ${showEarlier ? 'rotate-180' : ''}`} aria-hidden />
              {showEarlier ? 'Hide earlier updates' : `Show ${earlierCount} earlier update${earlierCount === 1 ? '' : 's'}`}
            </Button>
          )}
          <ol id="task-activity-feed" className="relative space-y-3 before:absolute before:top-2 before:bottom-2 before:left-[7px] before:w-px before:bg-line">
            {items.map((entry) =>
              entry.kind === 'activity' ? (
                <ActivityRow key={entry.item.id} activity={entry.item} />
              ) : (
                <CommentRow key={entry.item.id} comment={entry.item} onDelete={() => deleteComment.mutate(entry.item.id)} />
              ),
            )}
          </ol>
        </>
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
    <li className="relative flex items-start gap-2.5 text-[13px] text-ink-2">
      <span className="relative z-10 flex size-[15px] shrink-0 items-center justify-center bg-surface">{activityIcon(activity)}</span>
      <p className="leading-[18px]">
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
          className="ml-auto text-ink-3 opacity-0 transition-opacity group-hover:opacity-100 pointer-coarse:opacity-100 hover:text-danger focus:opacity-100"
          aria-label="Delete comment"
        >
          <Trash2 className="size-3.5" />
        </button>
      </div>
      <p className="text-[14px] leading-relaxed whitespace-pre-wrap break-words text-ink">
        <LinkedText text={comment.body} />
      </p>
    </li>
  )
}

/** Unposted comments by task, so closing the panel doesn't lose them. */
const commentDrafts = new Map<string, string>()

function CommentComposer({ taskId }: { taskId: string }) {
  const [body, setBodyState] = useState(() => commentDrafts.get(taskId) ?? '')
  const setBody = (text: string) => {
    setBodyState(text)
    commentDrafts.set(taskId, text)
  }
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
            <Kbd>{MOD}</Kbd>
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
