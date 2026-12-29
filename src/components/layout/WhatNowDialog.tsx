import { X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { cn } from '../../lib/cn'
import { formatEstimate } from '../../lib/duration'
import { estimateOf } from '../../lib/estimate'
import type { Task } from '../../lib/types'
import { customFreeTime, FREE_TIME, focusOrder, MAX_FREE_TIME, minutesFor, whatFits } from '../../lib/whatNow'
import { DueBadge, PriorityIcon, StatusIcon } from '../ui/Badges'
import { Button, IconButton } from '../ui/Button'
import { Modal } from '../ui/Overlay'

interface Props {
  /** The tasks to pick from: the ones that match the search and filters. */
  tasks: Task[]
  waiting: ReadonlyMap<string, readonly Task[]>
  onStart: (ids: string[]) => void
  onClose: () => void
}

/** Picks the most pressing tasks that fit the time someone has, ready to focus on. */
export function WhatNowDialog({ tasks, waiting, onStart, onClose }: Props) {
  const [preset, setPreset] = useState<number>(60)
  const [custom, setCustom] = useState<string | null>(null)
  const minutes = custom === null ? preset : customFreeTime(custom)
  const [skipped, setSkipped] = useState<string[]>([])
  const { tasks: ordered, promoted } = useMemo(() => focusOrder(tasks, waiting), [tasks, waiting])
  const choices = ordered.filter((t) => !skipped.includes(t.id))
  const picked = minutes === undefined ? [] : whatFits(choices, minutes)
  const total = picked.reduce((sum, t) => sum + minutesFor(t), 0)

  return (
    <Modal onClose={onClose} label="What now?" className="max-w-[440px]">
      <div className="p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-[20px] font-bold tracking-[-0.015em]">What now?</h2>
          <IconButton label="Close" onClick={onClose}>
            <X className="size-4" />
          </IconButton>
        </div>
        <div className="mt-2 flex items-center justify-between">
          <p id="free-time" className="text-[13px] font-medium text-ink-2">I have</p>
          <Button variant="ghost" size="sm" className="-mr-2 pointer-coarse:h-11" aria-expanded={custom !== null} onClick={() => setCustom(custom === null ? String(preset) : null)}>
            Custom
          </Button>
        </div>
        <div role="group" aria-labelledby="free-time" className="mt-1 grid grid-cols-4 gap-1 rounded-xl bg-surface-2 p-1">
          {FREE_TIME.map((m) => (
            <button key={m} type="button" autoFocus={m === preset} aria-pressed={custom === null && m === preset} onClick={() => { setPreset(m); setCustom(null) }}
              className={cn('h-10 rounded-lg text-[14px] font-semibold text-ink-2 transition-colors hover:text-ink', custom === null && m === preset && 'bg-surface text-ink shadow-card')}>
              {formatEstimate(m)}
            </button>
          ))}
        </div>
        {custom !== null && (
          <label className="mt-2 flex items-center gap-3 text-[13px] font-medium text-ink-2">
            <span>Minutes</span>
            <input type="text" inputMode="numeric" autoFocus value={custom} onChange={(event) => setCustom(event.target.value)}
              aria-invalid={minutes === undefined} aria-describedby={minutes === undefined ? 'what-now-summary' : undefined}
              className="h-11 min-w-0 w-24 rounded-lg border border-line bg-surface px-3 text-[16px] text-ink tabular" />
          </label>
        )}
        <ul className="mt-4 divide-y divide-line">
          {picked.map((t) => (
            <li key={t.id} className="flex min-h-12 items-center gap-2.5 py-1.5">
              <StatusIcon status={t.status} />
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-[14px] leading-snug font-medium break-words">{t.title}</p>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-ink-2 tabular">
                  <PriorityIcon priority={t.priority} />
                  {estimateOf(t) ? formatEstimate(minutesFor(t)) : <span title="No time set, so this is a guess">~{formatEstimate(minutesFor(t))}</span>}
                  {t.due_date && <DueBadge due={t.due_date} status={t.status} />}
                  {promoted.has(t.id) && <span className="font-medium text-accent-ink" title="Matching work depends on it and is more urgent">Helps unblock</span>}
                </p>
              </div>
              <IconButton label={`Not “${t.title}”`} title="Not now" onClick={() => setSkipped([...skipped, t.id])} className="pointer-coarse:size-11">
                <X className="size-4" />
              </IconButton>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex min-h-9 items-center justify-between gap-3">
          <p id="what-now-summary" role="status" className="text-[13px] text-ink-2 tabular">
            {minutes === undefined ? `Enter 1–${MAX_FREE_TIME} minutes.` : picked.length > 0 ? `${picked.length} ${picked.length === 1 ? 'task' : 'tasks'} · ${formatEstimate(total)}` : choices.length > 0 ? 'Nothing fits. Try more time.' : 'Nothing left to pick.'}
          </p>
          {minutes !== undefined && skipped.length > 0 && picked.length === 0 && <Button onClick={() => setSkipped([])}>Start again</Button>}
          {picked.length > 0 && <Button variant="primary" onClick={() => onStart(picked.map((t) => t.id))}>Start</Button>}
        </div>
      </div>
    </Modal>
  )
}
