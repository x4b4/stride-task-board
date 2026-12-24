import { ArrowRight, CalendarDays, CalendarX, Check, PartyPopper, Undo2, X } from 'lucide-react'
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react'
import { useUpdateTask } from '../../hooks/queries'
import { lateLabel, overdueTasks, stillToDecide } from '../../lib/catchUp'
import { inDays, todayISO } from '../../lib/dates'
import { topOf } from '../../lib/position'
import type { UndoEntry } from '../../lib/undo'
import type { Task, TaskPatch } from '../../lib/types'
import { PriorityIcon, StatusIcon } from '../ui/Badges'
import { Button, IconButton, Kbd } from '../ui/Button'
import { Modal } from '../ui/Overlay'

interface Props {
  /** The tasks to go through: the ones that match the search and filters. */
  tasks: Task[]
  allTasks: Task[]
  onOpenTask: (id: string) => void
  onClose: () => void
}

/** Goes through the overdue tasks one at a time. A decision is one click or one number key. */
export function CatchUpDialog({ tasks, allTasks, onOpenTask, onClose }: Props) {
  const update = useUpdateTask()
  // Fixed at the start, so finishing one doesn't shuffle the rest.
  const [ids] = useState(() => overdueTasks(tasks).map((t) => t.id))
  const [skipped, setSkipped] = useState<string[]>([])
  const [made, setMade] = useState<{ id: string; undo?: UndoEntry }[]>([])
  const left = stillToDecide(ids, skipped, allTasks)
  const task = left.at(0)

  const decide = (patch: TaskPatch) => {
    if (!task) return
    const undo = update(task.id, patch)
    setMade([...made, { id: task.id, undo }])
  }
  const skip = () => {
    if (!task) return
    setSkipped([...skipped, task.id])
    setMade([...made, { id: task.id }])
  }
  const back = () => {
    const last = made.at(-1)
    if (!last) return
    if (last.undo) last.undo.run()
    else setSkipped(skipped.filter((id) => id !== last.id))
    setMade(made.slice(0, -1))
  }

  const choices: { label: string; icon: ReactNode; run: () => void }[] = [
    { label: 'Today', icon: <CalendarDays className="size-4" />, run: () => decide({ due_date: todayISO() }) },
    { label: 'Tomorrow', icon: <CalendarDays className="size-4" />, run: () => decide({ due_date: inDays(1) }) },
    { label: 'In a week', icon: <CalendarDays className="size-4" />, run: () => decide({ due_date: inDays(7) }) },
    { label: 'No date', icon: <CalendarX className="size-4" />, run: () => decide({ due_date: null }) },
    { label: 'Done', icon: <Check className="size-4" />, run: () => decide({ status: 'done', position: topOf(allTasks, 'done') }) },
    { label: 'Skip', icon: <ArrowRight className="size-4" />, run: skip },
  ]

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.altKey || e.repeat) return
    if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
      e.preventDefault()
      back()
    } else if (!e.metaKey && !e.ctrlKey) choices[Number(e.key) - 1]?.run()
  })
  useEffect(() => {
    const listener = (e: KeyboardEvent) => onKey(e)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])

  return (
    <Modal onClose={onClose} label="Catch up" className="max-w-[440px]">
      <div className="p-5">
        <div className="flex items-center gap-2">
          <h2 className="font-display text-[20px] font-bold tracking-[-0.015em]">Catch up</h2>
          <p role="status" className="mr-auto text-[13px] text-ink-2 tabular">{task && `${left.length} left`}</p>
          {made.length > 0 && (
            <Button variant="ghost" size="sm" onClick={back}>
              <Undo2 className="size-3.5" />
              Back
            </Button>
          )}
          <IconButton label="Close" onClick={onClose}>
            <X className="size-4" />
          </IconButton>
        </div>
        {task ? (
          <>
            <div aria-live="polite" className="mt-4 rounded-xl bg-surface-2 p-4">
              <div key={task.id} className="animate-fade-in">
                <button type="button" onClick={() => onOpenTask(task.id)} title="Open the task" className="line-clamp-3 rounded-md text-left text-[17px] leading-snug font-semibold break-words hover:underline">
                  {task.title}
                </button>
                <p className="mt-2 flex items-center gap-2 text-[13px] text-ink-2">
                  <StatusIcon status={task.status} />
                  <PriorityIcon priority={task.priority} />
                  {lateLabel(task.due_date!)}
                </p>
              </div>
            </div>
            <div role="group" aria-label="What now?" className="mt-3 grid grid-cols-2 gap-2">
              {choices.map((c, i) => (
                <Button key={c.label} autoFocus={i === 0} onClick={c.run} className="h-11 justify-start">
                  {c.icon}
                  {c.label}
                  <span aria-hidden className="ml-auto text-ink-3">
                    <Kbd>{String(i + 1)}</Kbd>
                  </span>
                </Button>
              ))}
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center gap-3 pt-8 pb-3">
            <PartyPopper className="size-8 text-accent-ink" aria-hidden />
            <p role="status" className="text-[15px] font-medium">
              {skipped.length > 0 ? `That’s all. ${skipped.length} skipped.` : 'All caught up.'}
            </p>
            <Button variant="primary" autoFocus onClick={onClose}>
              Back to the board
            </Button>
          </div>
        )}
      </div>
    </Modal>
  )
}
