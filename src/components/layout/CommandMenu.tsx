import { Search } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { STATUS_META } from '../../lib/constants'
import { SearchWords } from '../../hooks/useSearchWords'
import { commandTaskContext, searchCommandTasks } from '../../lib/commandSearch'
import { searchWords } from '../../lib/searchMatch'
import { cn } from '../../lib/cn'
import type { Label, Task, TeamMember } from '../../lib/types'
import { StatusIcon } from '../ui/Badges'
import { Kbd } from '../ui/Button'
import { MatchedLine, Marked } from '../ui/Marked'
import { Modal } from '../ui/Overlay'

export interface Command {
  id: string
  label: string
  icon: ReactNode
  hint?: string
  /** The task it opens. */
  task?: Task
  context?: string
  run: () => void
}

/** ⌘K: jump to any task or run any action by typing part of its name. */
export function CommandMenu({ tasks, members, labels, commands, onOpenTask, onClose }: { tasks: Task[]; members: TeamMember[]; labels: Label[]; commands: Command[]; onOpenTask: (id: string) => void; onClose: () => void }) {
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)
  const listRef = useRef<HTMLUListElement>(null)

  const results = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/)
    const match = (text: string) => words.every((w) => text.toLowerCase().includes(w))
    const actions = commands.filter((c) => match(c.label))
    const matching = searchCommandTasks(tasks, query)
    const context = commandTaskContext(matching, members, labels)
    const found: Command[] = matching.map((t) => ({
      id: t.id,
      label: t.title,
      task: t,
      context: context.get(t.id),
      icon: <StatusIcon status={t.status} size={16} />,
      hint: STATUS_META[t.status].label,
      run: () => onOpenTask(t.id),
    }))
    // With nothing typed show what you can do; once typing, you're most likely after a task.
    return query.trim() ? [...found, ...actions] : [...actions, ...found]
  }, [query, commands, tasks, members, labels, onOpenTask])

  const words = useMemo(() => searchWords(query), [query])
  const active = Math.min(index, results.length - 1)
  useEffect(() => {
    listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const run = (c: Command | undefined) => {
    if (!c) return
    onClose()
    c.run()
  }

  return (
    <Modal onClose={onClose} label="Command menu" className="overflow-hidden">
      <div className="flex items-center gap-3 border-b border-line px-4">
        <Search className="size-4 shrink-0 text-ink-3" aria-hidden />
        <input
          autoFocus
          role="combobox"
          aria-expanded="true"
          aria-controls="command-list"
          aria-activedescendant={results[active] ? `command-${results[active].id}` : undefined}
          aria-label="Search tasks and actions"
          placeholder="Search tasks and actions"
          value={query}
          onChange={(e) => (setQuery(e.target.value), setIndex(0))}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              const step = e.key === 'ArrowDown' ? 1 : -1
              if (results.length) setIndex((active + step + results.length) % results.length)
            } else if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              e.preventDefault()
              run(results[active])
            }
          }}
          className="h-13 w-full bg-transparent text-[15px] outline-none placeholder:text-ink-3"
        />
        <Kbd>Esc</Kbd>
      </div>
      <SearchWords value={words}>
      <ul ref={listRef} id="command-list" role="listbox" aria-label="Results" className="scrollbar-thin max-h-[52vh] overflow-y-auto p-2">
        {results.map((c, i) => (
          <li
            key={c.id}
            id={`command-${c.id}`}
            role="option"
            aria-selected={i === active}
            onMouseMove={() => setIndex(i)}
            onClick={() => run(c)}
            className={cn(
              'flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-3 py-1.5 text-[14px]',
              i === active ? 'bg-accent-soft text-accent-ink' : 'text-ink',
            )}
          >
            <span className="flex size-5 shrink-0 items-center justify-center">{c.icon}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate"><Marked text={c.label} /></span>
              {c.context && <span className="block text-[12.5px] leading-snug break-words text-ink-2" title={c.context}>{c.context}</span>}
              {c.task && <MatchedLine task={c.task} className="truncate" />}
            </span>
            {c.hint && <span className={cn('shrink-0 text-[12px]', i === active ? 'text-accent-ink' : 'text-ink-2')}>{c.hint}</span>}
          </li>
        ))}
        {results.length === 0 && <li className="px-3 py-8 text-center text-[13.5px] text-ink-3">Nothing matches “{query}”.</li>}
      </ul>
      </SearchWords>
    </Modal>
  )
}
