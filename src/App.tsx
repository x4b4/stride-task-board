import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Board } from './components/board/Board'
import { BoardSkeleton, ErrorState, SetupRequired, SplashScreen } from './components/layout/States'
import { Sidebar } from './components/layout/Sidebar'
import { Toolbar } from './components/layout/Toolbar'
import { CreateTaskModal } from './components/task/CreateTaskModal'
import { TaskDetailDrawer } from './components/task/TaskDetailDrawer'
import { useCreateTask, useLabels, useMembers, useRealtimeTasks, useTasks, useUpdateTask } from './hooks/queries'
import { useGuestSession } from './hooks/useGuestSession'
import { isFiltering, matchesFilters } from './lib/filters'
import { isSupabaseConfigured } from './lib/supabase'
import { EMPTY_FILTERS, type Filters, type Status } from './lib/types'

export default function App() {
  const { state, retry } = useGuestSession()
  if (!isSupabaseConfigured) return <SetupRequired />
  if (state.status === 'loading') return <SplashScreen />
  if (state.status === 'error') return <ErrorState message={state.message} onRetry={retry} />
  return <Workspace key={state.user.id} userId={state.user.id} />
}

const isTyping = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))

function Workspace({ userId }: { userId: string }) {
  const tasksQuery = useTasks()
  const { data: members = [] } = useMembers()
  const { data: labels = [] } = useLabels()
  useRealtimeTasks(userId)

  const updateTask = useUpdateTask()
  const createTask = useCreateTask()

  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS)
  const [menuOpen, setMenuOpen] = useState(false)
  const [createStatus, setCreateStatus] = useState<Status | null>(null)
  const [openTaskId, setOpenTaskId] = useState<string | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  const allTasks = useMemo(() => tasksQuery.data ?? [], [tasksQuery.data])
  const visibleTasks = useMemo(() => allTasks.filter((t) => matchesFilters(t, filters)), [allTasks, filters])
  const isFiltered = isFiltering(filters)
  const openTask = openTaskId ? allTasks.find((t) => t.id === openTaskId) : undefined

  const lookups = useMemo(
    () => ({ members: new Map(members.map((m) => [m.id, m])), labels: new Map(labels.map((l) => [l.id, l])) }),
    [members, labels],
  )

  // Global shortcuts: C = new task, / = search.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target) || document.querySelector('[role="dialog"]')) return
      if (e.key === 'c' || e.key === 'C') {
        e.preventDefault()
        setCreateStatus('todo')
      } else if (e.key === '/') {
        e.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const onMove = useCallback(
    (id: string, status: Status, position: number) => updateTask(id, { status, position }, { errorTitle: 'Couldn’t move the task' }),
    [updateTask],
  )
  const onQuickAdd = useCallback((status: Status, title: string) => createTask.mutate({ title, status }), [createTask])

  return (
    <div className="flex h-full">
      {/* Sidebar: static on desktop, slide-over on mobile */}
      <aside className="hidden w-[264px] shrink-0 border-r border-line lg:block">
        <Sidebar tasks={allTasks} filters={filters} onFiltersChange={setFilters} />
      </aside>
      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="animate-fade-in absolute inset-0 bg-black/30" onClick={() => setMenuOpen(false)} />
          <aside className="animate-slide-in-left absolute inset-y-0 left-0 w-[280px] shadow-overlay">
            <Sidebar tasks={allTasks} filters={filters} onFiltersChange={setFilters} onClose={() => setMenuOpen(false)} />
          </aside>
        </div>
      )}

      <main className="flex min-w-0 flex-1 flex-col">
        <Toolbar
          ref={searchRef}
          filters={filters}
          onFiltersChange={setFilters}
          members={members}
          labels={labels}
          onCreate={() => setCreateStatus('todo')}
          onOpenMenu={() => setMenuOpen(true)}
        />
        <div className="min-h-0 flex-1">
          {tasksQuery.isPending ? (
            <BoardSkeleton />
          ) : tasksQuery.isError ? (
            <ErrorState message={tasksQuery.error.message} onRetry={() => void tasksQuery.refetch()} />
          ) : (
            <Board
              tasks={visibleTasks}
              allTasks={allTasks}
              filtered={isFiltered}
              onOpen={setOpenTaskId}
              onMove={onMove}
              onQuickAdd={onQuickAdd}
              onOpenCreate={setCreateStatus}
              {...lookups}
            />
          )}
        </div>
      </main>

      {createStatus && <CreateTaskModal initialStatus={createStatus} onClose={() => setCreateStatus(null)} />}
      {openTask && <TaskDetailDrawer key={openTask.id} task={openTask} onClose={() => setOpenTaskId(null)} />}
    </div>
  )
}
