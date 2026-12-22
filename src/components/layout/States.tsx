import { AlertTriangle, RotateCw } from 'lucide-react'
import type { ReactNode } from 'react'
import { STATUSES } from '../../lib/types'
import { Button } from '../ui/Button'
import { Logo } from '../ui/Logo'
import { isDemo } from '../../lib/mode'

export function BoardSkeleton() {
  return (
    <div className="flex h-full gap-3 overflow-hidden px-4 pb-6 sm:gap-4 sm:px-6" aria-busy="true" aria-label="Loading board">
      {STATUSES.map((s, col) => (
        <div key={s} className="w-[85vw] max-w-[320px] shrink-0 sm:w-auto sm:min-w-[250px] sm:max-w-[360px] sm:flex-1">
          <div className="flex h-12 items-center gap-2 rounded-t-2xl bg-column px-3.5">
            <div className="skeleton size-3.5 rounded-full" />
            <div className="skeleton h-3 w-20 rounded" />
          </div>
          <div className="space-y-2 rounded-b-2xl bg-column p-2 pt-0">
            {Array.from({ length: 3 - (col % 2) }).map((_, i) => (
              <div key={i} className="rounded-xl bg-surface p-3 shadow-card">
                <div className="skeleton h-3.5 rounded" style={{ width: `${80 - i * 15}%` }} />
                <div className="skeleton mt-2 h-3.5 w-1/2 rounded" />
                <div className="mt-3 flex gap-2">
                  <div className="skeleton h-4 w-10 rounded" />
                  <div className="skeleton ml-auto size-5 rounded-full" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

export function CenteredMessage({ icon, title, children, action }: { icon: ReactNode; title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex h-full items-center justify-center p-6">
      <div className="animate-pop-in max-w-sm text-center">
        <div className="mx-auto mb-4 flex size-11 items-center justify-center rounded-xl bg-surface shadow-card">{icon}</div>
        <h2 className="font-display text-[20px] font-bold tracking-[-0.01em]">{title}</h2>
        <div className="mt-1.5 text-[14px] leading-relaxed text-ink-2">{children}</div>
        {action && <div className="mt-5">{action}</div>}
      </div>
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <CenteredMessage
      icon={<AlertTriangle className="size-5 text-danger" />}
      title="We couldn’t load your board"
      action={
        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="primary" onClick={onRetry}>
            <RotateCw className="size-3.5" /> Try again
          </Button>
          {/* The demo needs no server, so there's always something to try. */}
          {!isDemo && <Button onClick={() => location.assign('?demo')}>Open the demo board</Button>}
        </div>
      }
    >
      {message}
    </CenteredMessage>
  )
}

export function SplashScreen() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3" aria-busy="true">
      <div className="animate-pulse">
        <Logo size={52} />
      </div>
      <p className="text-[13px] text-ink-3">Setting up your board…</p>
    </div>
  )
}
