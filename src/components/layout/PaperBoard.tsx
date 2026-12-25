import { useEffect, useState } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { parseDescription } from '../../lib/checklist'
import { STATUS_META } from '../../lib/constants'
import { todayISO } from '../../lib/dates'
import { paperDate, paperSections } from '../../lib/paper'
import { BOARD_NAME_KEY, DEFAULT_BOARD_NAME, prefs } from '../../lib/storage'
import type { Filters, Task, TeamMember } from '../../lib/types'

/** The matching tasks as a plain list. index.css shows it only on paper, in place of the app. */
export function PaperBoard({ tasks, filters, members }: { tasks: Task[]; filters: Filters; members: ReadonlyMap<string, TeamMember> }) {
  const [printed, setPrinted] = useState(0)
  useEffect(() => {
    // The page is captured as soon as this returns, so draw it now. It stays after, because some phones say printing ended too early.
    const draw = () => flushSync(() => setPrinted((n) => n + 1))
    window.addEventListener('beforeprint', draw)
    return () => window.removeEventListener('beforeprint', draw)
  }, [])
  if (!printed) return null
  const sections = paperSections(tasks, filters)
  return createPortal(
    <div className="paper">
      <h1>{prefs.get(BOARD_NAME_KEY) ?? DEFAULT_BOARD_NAME}</h1>
      <p>{paperDate(todayISO())}</p>
      {sections.length === 0 && <p>No open tasks.</p>}
      {sections.map(({ status, tasks: list }) => (
        <section key={status}>
          <h2>{STATUS_META[status].label} ({list.length})</h2>
          <ul>
            {list.map((task) => {
              const people = task.assignee_ids.flatMap((id) => members.get(id)?.name ?? []).join(', ')
              const facts = [task.priority === 'high' && 'High priority', people, task.due_date && paperDate(task.due_date)].filter(Boolean).join(' · ')
              return (
                <li key={task.id}>
                  <Box done={task.status === 'done'} />
                  <div>
                    <div className="paper-task"><b>{task.title}</b>{facts && <span>{facts}</span>}</div>
                    {parseDescription(task.description).items.map((item, i) => (
                      <div key={i} className="paper-step"><Box done={item.done} />{item.text}</div>
                    ))}
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>,
    document.body,
  )
}

const Box = ({ done }: { done: boolean }) => <i className="paper-box">{done && '✓'}</i>
