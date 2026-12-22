import { MessageSquare } from 'lucide-react'
import { useState } from 'react'
import { STATUS_META } from '../../lib/constants'
import { parseDescription } from '../../lib/checklist'
import { cn } from '../../lib/cn'
import { sortTasks, SORTS, type Sort } from '../../lib/sort'
import { prefs, SORT_KEY } from '../../lib/storage'
import { STATUSES, type Label, type Task, type TeamMember } from '../../lib/types'
import { AvatarStack } from '../ui/Avatar'
import { CompleteButton, DueBadge, LabelPill, PriorityIcon } from '../ui/Badges'
import { ChecklistCount, type CardLookups } from './TaskCard'

interface ListViewProps extends CardLookups {
  tasks: Task[]
  onOpen: (id: string) => void
  onToggleDone: (task: Task) => void
}

/** The same tasks as compact rows, grouped by status, for scanning a long board. */
export function ListView({ tasks, onOpen, onToggleDone, members, labels }: ListViewProps) {
  const [sort, setSort] = useState<Sort>(() => {
    const saved = prefs.get(SORT_KEY)
    return saved && saved in SORTS ? (saved as Sort) : 'board'
  })
  const groups = STATUSES.map((status) => ({
    status,
    tasks: sortTasks(tasks.filter((t) => t.status === status), sort),
  })).filter((g) => g.tasks.length > 0)

  if (groups.length === 0) {
    return <p className="px-6 py-16 text-center text-[14px] text-ink-3">No tasks to show here yet.</p>
  }

  return (
    <div className="scrollbar-thin h-full overflow-y-auto px-4 pb-6 sm:px-6">
      <label className="float-right flex h-9 items-center gap-2 text-[13px] text-ink-3">
        Sort by
        <select
          value={sort}
          onChange={(e) => {
            setSort(e.target.value as Sort)
            prefs.set(SORT_KEY, e.target.value)
          }}
          className="h-8 rounded-lg bg-surface px-2 text-[13px] font-medium text-ink shadow-card"
        >
          {Object.entries(SORTS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {groups.map((g) => (
        <section key={g.status} aria-label={STATUS_META[g.status].label} className="mb-5">
          <h2 className="flex h-9 items-center gap-2 font-display text-[15px] font-bold">
            <span className="h-4 w-1.5 -skew-x-[15deg] rounded-[3px]" style={{ backgroundColor: STATUS_META[g.status].color }} aria-hidden />
            {STATUS_META[g.status].label}
            <span className="font-sans text-[13px] font-medium text-ink-3 tabular">{g.tasks.length}</span>
          </h2>
          <ul className="overflow-hidden rounded-2xl bg-surface shadow-card">
            {g.tasks.map((task) => (
              <Row key={task.id} task={task} onOpen={onOpen} onToggleDone={onToggleDone} members={members} labels={labels} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

function Row({ task, onOpen, onToggleDone, members, labels }: CardLookups & { task: Task; onOpen: (id: string) => void; onToggleDone: (t: Task) => void }) {
  const { items } = parseDescription(task.description)
  const done = task.status === 'done'
  return (
    <li className="relative flex min-h-12 flex-wrap items-center gap-x-3 gap-y-1 border-t border-line px-3.5 py-2 first:border-t-0 hover:bg-surface-2/60">
      <span className="relative z-10 inline-flex">
        <CompleteButton status={task.status} title={task.title} onToggle={() => onToggleDone(task)} />
      </span>
      <PriorityIcon priority={task.priority} />
      <button
        type="button"
        onClick={() => onOpen(task.id)}
        // The ::after covers the row, so all of it is clickable but it's still one real button.
        className={cn('min-w-0 flex-1 basis-40 text-left text-[14px] font-medium after:absolute after:inset-0', done ? 'text-ink-3 line-through decoration-ink-3/40' : 'text-ink')}
      >
        {task.title}
      </button>
      <span className="flex flex-wrap items-center gap-2">
        {task.label_ids.map((id) => labels.get(id)).filter((l): l is Label => !!l).map((l) => (
          <LabelPill key={l.id} label={l} />
        ))}
        {items.length > 0 && <ChecklistCount items={items} />}
        {task.comment_count > 0 && (
          <span className="inline-flex items-center gap-1 text-[12px] text-ink-3 tabular">
            <MessageSquare className="size-3.5" aria-label="Comments" /> {task.comment_count}
          </span>
        )}
        {task.due_date && <DueBadge due={task.due_date} status={task.status} />}
        <AvatarStack members={task.assignee_ids.map((id) => members.get(id)).filter((m): m is TeamMember => !!m)} />
      </span>
    </li>
  )
}
