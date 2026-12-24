import { format } from 'date-fns'
import { Check, Copy, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useFinishedSince } from '../../hooks/queries'
import { cn } from '../../lib/cn'
import { PERIODS, periodStart, statusUpdate, type Period } from '../../lib/statusUpdate'
import type { Task, TeamMember } from '../../lib/types'
import { Button, IconButton } from '../ui/Button'
import { Modal } from '../ui/Overlay'

interface Props {
  tasks: Task[]
  members: Map<string, TeamMember>
  waiting: Map<string, Task[]>
  filtered: boolean
  onClose: () => void
}

/** Turns the board into a short update to paste in a chat or email. The text can be edited before copying. */
export function StatusUpdateDialog({ tasks, members, waiting, filtered, onClose }: Props) {
  const [period, setPeriod] = useState<Period>('day')
  const since = periodStart(period)
  const finished = useFinishedSince(tasks, since)
  const [edited, setEdited] = useState<string | null>(null)
  const [copied, setCopied] = useState<'yes' | 'failed' | null>(null)
  const box = useRef<HTMLTextAreaElement>(null)
  const text = edited ?? (finished.data ? statusUpdate(tasks, finished.data.map((f) => f.task), { members, waiting }) : '')
  const labels: Record<Period, string> = { day: `Since ${format(periodStart('day'), 'EEEE')}`, week: 'Last 7 days' }

  useEffect(() => {
    if (copied !== 'yes') return
    const timer = setTimeout(() => setCopied(null), 2000)
    return () => clearTimeout(timer)
  }, [copied])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied('yes')
    } catch {
      // Selected, so it can still be copied by hand.
      box.current?.select()
      setCopied('failed')
    }
  }

  return (
    <Modal onClose={onClose} label="Status update" className="max-w-[520px]">
      <div className="p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-[20px] font-bold tracking-[-0.015em]">Status update</h2>
          <IconButton label="Close" onClick={onClose}>
            <X className="size-4" />
          </IconButton>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
          <div role="group" aria-label="Finished tasks to include" className="flex rounded-[10px] bg-surface-2 p-1">
            {PERIODS.map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={period === p}
                onClick={() => (setPeriod(p), setEdited(null))}
                className={cn('h-8 rounded-lg px-3 text-[13px] font-medium transition-colors', period === p ? 'bg-surface text-ink shadow-card' : 'text-ink-2 hover:text-ink')}
              >
                {labels[p]}
              </button>
            ))}
          </div>
          {filtered && <span className="text-[13px] text-ink-2">Matching tasks only</span>}
        </div>
        {finished.isError ? (
          <div role="alert" className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-surface-2 py-2 pr-2 pl-3 text-[13.5px]">
            Couldn’t load finished tasks.
            <Button size="sm" onClick={() => void finished.refetch()}>
              Try again
            </Button>
          </div>
        ) : (
          <textarea
            ref={box}
            rows={13}
            value={text}
            onChange={(e) => setEdited(e.target.value)}
            placeholder={finished.isPending ? 'Loading…' : 'Nothing finished or under way.'}
            aria-label="Update text"
            className="scrollbar-thin mt-3 block max-h-[50vh] w-full resize-y rounded-xl bg-surface-2 px-3 py-2.5 text-[14px] leading-relaxed outline-none placeholder:text-ink-2 focus:ring-2 focus:ring-accent"
          />
        )}
        <div className="mt-4 flex items-center justify-end gap-3">
          <p role="status" className="text-[13px] text-ink-2">
            {copied === 'failed' ? 'Couldn’t copy. The text is selected, so copy it yourself.' : <span className="sr-only">{copied && 'Copied'}</span>}
          </p>
          <Button variant="primary" disabled={!text.trim()} onClick={() => void copy()}>
            {copied === 'yes' ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
            {copied === 'yes' ? 'Copied' : 'Copy'}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
